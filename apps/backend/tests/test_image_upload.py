"""Admin photo upload: what is accepted, what is cleaned, and every way it must refuse. Container-free (fake object store)."""
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from configuration.config import settings
from main import create_app
from media.images import MAX_EDGE, clean_image
from media.store import parse_endpoint
from tests.admin_stub import open_legacy_admin

KEY = "k" * 40
PUBLIC = "https://pub.example.test"


class FakeStore:
    def __init__(self, used=0, fail=False):
        self.used, self.fail, self.puts = used, fail, []

    def used_bytes(self):
        return self.used

    def put(self, key, data, content_type):
        if self.fail:
            raise RuntimeError("secret-bucket-detail")
        self.puts.append((key, data, content_type))

    def public_url(self, key):
        return f"{PUBLIC}/{key}"


def png(size=(40, 30), color=(150, 30, 60)):
    out = io.BytesIO()
    Image.new("RGB", size, color).save(out, "PNG")
    return out.getvalue()


def jpeg_with_exif():
    exif = Image.Exif()
    exif[0x010F] = "SecretCameraMaker"  # Make
    out = io.BytesIO()
    Image.new("RGB", (40, 30), (10, 120, 60)).save(out, "JPEG", exif=exif)
    return out.getvalue()


@pytest.fixture
def api(monkeypatch):
    store = FakeStore()
    monkeypatch.setattr("routes.upload_routes.get_image_store", lambda: store)
    client = TestClient(open_legacy_admin(create_app(), monkeypatch, KEY))
    client.headers["X-Admin-Key"] = KEY
    return client, store


def upload(client, data, name="photo.png", content_type="image/png"):
    return client.post("/v1/admin/uploads/images", files={"file": (name, data, content_type)})


def test_png_is_stored_and_its_public_url_returned(api):
    client, store = api
    response = upload(client, png())
    assert response.status_code == 201
    body = response.json()
    assert body["url"] == f"{PUBLIC}/{body['key']}" and body["key"].startswith("products/") and body["key"].endswith(".png")
    assert (body["width"], body["height"], body["content_type"]) == (40, 30, "image/png")
    assert [(key, ctype) for key, _, ctype in store.puts] == [(body["key"], "image/png")]


def test_the_same_picture_always_gets_the_same_key(api):
    client, _ = api
    assert upload(client, png()).json()["key"] == upload(client, png()).json()["key"]
    assert upload(client, png(color=(1, 2, 3))).json()["key"] != upload(client, png()).json()["key"]


def test_jpeg_metadata_is_removed_before_storing(api):
    client, store = api
    original = jpeg_with_exif()
    assert Image.open(io.BytesIO(original)).getexif().get(0x010F) == "SecretCameraMaker"
    assert upload(client, original, "p.jpg", "image/jpeg").status_code == 201
    stored = Image.open(io.BytesIO(store.puts[0][1]))
    assert stored.format == "JPEG" and not stored.getexif()


def test_big_pictures_are_scaled_down():
    clean = clean_image(png((MAX_EDGE * 2, 100)))
    assert clean.width == MAX_EDGE and clean.height == 50


@pytest.mark.parametrize("data,name,ctype,status", [
    (b"GIF89a" + b"\x00" * 40, "a.png", "image/png", 422),          # not decodable as a PNG/JPEG at all
    (b"just some text, renamed", "notes.png", "image/png", 422),
    (png(), "a.pdf", "application/pdf", 415),                         # declared type is refused before reading
    (png()[:60], "cut.png", "image/png", 422),                         # truncated file
])
def test_things_that_are_not_png_or_jpeg_are_refused(api, data, name, ctype, status):
    client, store = api
    assert upload(client, data, name, ctype).status_code == status
    assert store.puts == []


def test_a_real_gif_with_an_image_type_is_unsupported(api):
    client, store = api
    out = io.BytesIO()
    Image.new("P", (8, 8)).save(out, "GIF")
    assert upload(client, out.getvalue(), "a.png", "image/png").status_code == 415
    assert store.puts == []


def test_an_image_with_too_many_pixels_is_refused_without_decoding_it(api):
    client, store = api
    out = io.BytesIO()
    Image.new("1", (9000, 9000)).save(out, "PNG")   # ~81 megapixels, a few KB on the wire
    assert len(out.getvalue()) < 100_000
    assert upload(client, out.getvalue()).status_code == 422
    assert store.puts == []


def test_oversized_uploads_are_refused(api, monkeypatch):
    client, store = api
    monkeypatch.setattr(settings, "upload_max_bytes", 1000)
    assert upload(client, png((400, 400))).status_code == 413            # caught from the declared length
    assert upload(client, b"x" * 1100).status_code == 413                # caught while reading
    assert store.puts == []


def test_uploads_need_an_admin_credential(api):
    client, store = api
    client.headers.pop("X-Admin-Key")
    assert upload(client, png()).status_code == 401
    assert store.puts == []


def test_unconfigured_storage_answers_503_and_touches_nothing(monkeypatch):
    monkeypatch.setattr("routes.upload_routes.get_image_store", lambda: None)
    client = TestClient(open_legacy_admin(create_app(), monkeypatch, KEY))
    response = client.post("/v1/admin/uploads/images", headers={"X-Admin-Key": KEY}, files={"file": ("a.png", png(), "image/png")})
    assert response.status_code == 503 and "UPLOAD_" in response.json()["detail"]


def test_uploads_stop_at_90_percent_of_the_free_storage(api, monkeypatch):
    client, store = api
    monkeypatch.setattr(settings, "upload_storage_limit_bytes", 10_000)
    store.used = 8_999
    assert upload(client, png()).status_code == 201
    store.used = 9_000
    blocked = upload(client, png(color=(9, 9, 9)))
    assert blocked.status_code == 507 and "90%" in blocked.json()["detail"]
    assert len(store.puts) == 1                                           # nothing was written once blocked


def test_storage_errors_are_a_502_that_does_not_leak_details(api):
    client, store = api
    store.fail = True
    response = upload(client, png())
    assert response.status_code == 502 and "secret-bucket-detail" not in response.text


def test_endpoint_may_be_given_with_or_without_the_bucket():
    assert parse_endpoint("https://abc.r2.cloudflarestorage.com/my-bucket", "") == ("https://abc.r2.cloudflarestorage.com", "my-bucket")
    assert parse_endpoint("https://abc.r2.cloudflarestorage.com", "other") == ("https://abc.r2.cloudflarestorage.com", "other")
    assert parse_endpoint("https://abc.r2.cloudflarestorage.com/my-bucket", "explicit")[1] == "explicit"


def test_s3_adapter_writes_immutable_public_objects_and_counts_bucket_usage():
    from botocore.stub import Stubber

    from media.store import S3ImageStore

    store = S3ImageStore("https://abc.r2.cloudflarestorage.com", "shop", "id", "secret", PUBLIC + "/")
    with Stubber(store._client) as stub:
        stub.add_response("put_object", {}, {"Bucket": "shop", "Key": "products/a.png", "Body": b"x", "ContentType": "image/png",
                                              "CacheControl": "public, max-age=31536000, immutable"})
        store.put("products/a.png", b"x", "image/png")
        assert store.public_url("products/a.png") == f"{PUBLIC}/products/a.png"

        # two pages of listing are added together once, then the total is remembered (and grows with new uploads)
        stub.add_response("list_objects_v2", {"IsTruncated": True, "NextContinuationToken": "t", "Contents": [{"Key": "a", "Size": 100}]}, {"Bucket": "shop"})
        stub.add_response("list_objects_v2", {"IsTruncated": False, "Contents": [{"Key": "b", "Size": 250}]}, {"Bucket": "shop", "ContinuationToken": "t"})
        assert store.used_bytes() == 350
        assert store.used_bytes() == 350
        stub.assert_no_pending_responses()
