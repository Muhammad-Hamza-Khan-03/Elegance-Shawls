"""Validation and cleaning of admin-uploaded product photos.

Only PNG and JPEG are accepted, decided by decoding the bytes: the file name and the declared content type are never trusted.
The image is re-encoded, which drops EXIF (GPS, camera, owner) and any data hidden after the image, and is scaled down to MAX_EDGE.
"""
import hashlib
import io
from dataclasses import dataclass

from PIL import Image, UnidentifiedImageError

FORMATS = {"PNG": ("png", "image/png"), "JPEG": ("jpg", "image/jpeg")}
ALLOWED_CONTENT_TYPES = frozenset(content_type for _, content_type in FORMATS.values())
MAX_EDGE = 2400
MAX_PIXELS = 40_000_000  # checked from the header, before any pixel is decoded (decompression bombs)


class ImageRejected(ValueError):
    def __init__(self, code: str, message: str, status: int = 422):
        super().__init__(message)
        self.code, self.status = code, status


@dataclass(frozen=True)
class CleanImage:
    data: bytes
    key: str  # content-addressed: the same picture always lands on the same key
    content_type: str
    width: int
    height: int


def clean_image(raw: bytes) -> CleanImage:
    try:
        image = Image.open(io.BytesIO(raw))
        fmt = image.format
    except (UnidentifiedImageError, OSError, ValueError):
        raise ImageRejected("not_an_image", "That file is not a PNG or JPEG image.") from None
    if fmt not in FORMATS:
        raise ImageRejected("unsupported_type", "Only PNG and JPEG images are accepted.", 415)
    if image.width * image.height > MAX_PIXELS:
        raise ImageRejected("too_many_pixels", "That image is too large. Resize it to under 40 megapixels and try again.")
    try:
        image.load()
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise ImageRejected("corrupt_image", "That image file is damaged and could not be read.") from None

    image.thumbnail((MAX_EDGE, MAX_EDGE))
    extension, content_type = FORMATS[fmt]
    out = io.BytesIO()
    if fmt == "JPEG":
        if image.mode not in ("RGB", "L"):
            image = image.convert("RGB")
        image.save(out, "JPEG", quality=90, optimize=True)
    else:
        image.save(out, "PNG", optimize=True)
    data = out.getvalue()
    key = f"products/{hashlib.sha256(data).hexdigest()[:40]}.{extension}"
    return CleanImage(data=data, key=key, content_type=content_type, width=image.width, height=image.height)
