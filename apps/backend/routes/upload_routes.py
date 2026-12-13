"""Admin photo upload. Returns the public URL of the stored image; the product forms then save that URL like any other."""
import asyncio
import logging

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from pydantic import BaseModel

from configuration.config import settings
from media.images import ALLOWED_CONTENT_TYPES, ImageRejected, clean_image
from media.store import get_image_store
from security.admin_auth import require_admin

logger = logging.getLogger("elegance.media")
MULTIPART_OVERHEAD = 64 * 1024


def _limit_body(request: Request) -> None:
    """Refuse an oversized body from its header, before the multipart parser buffers it."""
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > settings.upload_max_bytes + MULTIPART_OVERHEAD:
        raise HTTPException(413, f"Images can be at most {settings.upload_max_bytes // 1_000_000} MB.")


router = APIRouter(prefix="/v1/admin/uploads", tags=["Uploads"], dependencies=[Depends(require_admin), Depends(_limit_body)])


class UploadedImage(BaseModel):
    url: str
    key: str
    content_type: str
    width: int
    height: int
    bytes: int


@router.post("/images", response_model=UploadedImage, status_code=201)
async def upload_image(file: UploadFile = File(...)):
    store = get_image_store()
    if store is None:
        raise HTTPException(503, "Image uploads are not configured. Set the UPLOAD_* values and restart the API.")
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(415, "Only PNG and JPEG images are accepted.")
    raw = await file.read(settings.upload_max_bytes + 1)
    if len(raw) > settings.upload_max_bytes:
        raise HTTPException(413, f"Images can be at most {settings.upload_max_bytes // 1_000_000} MB.")
    try:
        image = await asyncio.to_thread(clean_image, raw)
    except ImageRejected as exc:
        raise HTTPException(exc.status, str(exc)) from None
    try:
        used = await asyncio.to_thread(store.used_bytes)
        threshold = settings.upload_storage_limit_bytes * settings.upload_block_at_percent // 100
        if used >= threshold:
            logger.warning("image uploads blocked: %s of %s bytes used", used, settings.upload_storage_limit_bytes)
            raise HTTPException(507, f"Image storage is {used * 100 // settings.upload_storage_limit_bytes}% full "
                                     f"(uploads stop at {settings.upload_block_at_percent}%). Delete unused images from the bucket or raise the storage limit.")
        await asyncio.to_thread(store.put, image.key, image.data, image.content_type)
    except HTTPException:
        raise
    except Exception:  # noqa: BLE001 - any storage failure is the same answer to the admin; the detail is logged
        logger.exception("image upload to object storage failed")
        raise HTTPException(502, "The image could not be saved. Try again in a moment.") from None
    return UploadedImage(url=store.public_url(image.key), key=image.key, content_type=image.content_type,
                         width=image.width, height=image.height, bytes=len(image.data))
