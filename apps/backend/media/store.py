"""Where uploaded product photos live: an S3-compatible bucket (Cloudflare R2, AWS S3, ...) configured by UPLOAD_* settings.

Photos are served straight from the bucket's public URL (UPLOAD_PUBLIC_BASE_URL), never through this API. Keys are content hashes, so
an upload is idempotent and a cached copy can never go stale.
"""
import logging
import time
from functools import lru_cache
from typing import Protocol
from urllib.parse import urlsplit

from configuration.config import settings

logger = logging.getLogger("elegance.media")


class ImageStore(Protocol):
    def put(self, key: str, data: bytes, content_type: str) -> None: ...
    def used_bytes(self) -> int: ...
    def public_url(self, key: str) -> str: ...


def parse_endpoint(endpoint: str, bucket: str) -> tuple[str, str]:
    """Accepts the bare endpoint or the R2 dashboard form `https://<account>.r2.cloudflarestorage.com/<bucket>`."""
    parts = urlsplit(endpoint.strip())
    base = f"{parts.scheme}://{parts.netloc}"
    return base, bucket.strip() or parts.path.strip("/").split("/")[0]


USAGE_TTL_SECONDS = 300  # listing the bucket costs a request per 1000 objects, so the total is remembered for a few minutes


class S3ImageStore:
    def __init__(self, endpoint: str, bucket: str, access_key_id: str, secret_access_key: str, public_base_url: str):
        import boto3
        from botocore.config import Config

        self.bucket, self._base = bucket, public_base_url.rstrip("/")
        self._usage: tuple[float, int] | None = None
        self._client = boto3.client(
            "s3", endpoint_url=endpoint, aws_access_key_id=access_key_id, aws_secret_access_key=secret_access_key,
            region_name="auto", config=Config(signature_version="s3v4", retries={"max_attempts": 3}, connect_timeout=5, read_timeout=20),
        )

    def put(self, key: str, data: bytes, content_type: str) -> None:
        self._client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type,
                                CacheControl="public, max-age=31536000, immutable")
        if self._usage:  # keep the remembered total honest between listings
            self._usage = (self._usage[0], self._usage[1] + len(data))

    def used_bytes(self) -> int:
        """Everything the bucket holds, which is what the provider's free storage allowance counts."""
        if self._usage and time.monotonic() - self._usage[0] < USAGE_TTL_SECONDS:
            return self._usage[1]
        pages = self._client.get_paginator("list_objects_v2").paginate(Bucket=self.bucket)
        total = sum(item["Size"] for page in pages for item in page.get("Contents", []))
        self._usage = (time.monotonic(), total)
        return total

    def public_url(self, key: str) -> str:
        return f"{self._base}/{key}"


@lru_cache(maxsize=2)
def _build(endpoint: str, bucket: str, key_id: str, secret: str, base_url: str) -> S3ImageStore:
    return S3ImageStore(endpoint, bucket, key_id, secret, base_url)


def get_image_store() -> ImageStore | None:
    """None until every UPLOAD_* value is set; uploads then answer 503 and nothing else in the API is affected."""
    if not (settings.upload_s3_endpoint and settings.upload_s3_access_key_id and settings.upload_s3_secret_access_key and settings.upload_public_base_url):
        return None
    endpoint, bucket = parse_endpoint(settings.upload_s3_endpoint, settings.upload_s3_bucket)
    if not bucket:
        return None
    return _build(endpoint, bucket, settings.upload_s3_access_key_id, settings.upload_s3_secret_access_key, settings.upload_public_base_url)
