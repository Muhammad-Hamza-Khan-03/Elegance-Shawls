import pytest
from fastapi import HTTPException

from routes.product_routes import _https_only
from schemas.product_schema import ProductCreateSchema


def _payload(url):
    return ProductCreateSchema.model_validate({
        "name": "Shawl", "slug": "shawl", "cover_image_url": url, "price": 10,
        "variants": [{"name": "V", "image_url": "https://img.example/v.jpg", "price": 10}]})


def test_https_image_url_is_accepted():
    _https_only(_payload("https://img.example/a.jpg"))


@pytest.mark.parametrize("url", ["javascript:alert(1)", "data:image/png;base64,AAAA", "http://img.example/a.jpg", "//img.example/a.jpg", "/a.jpg", "https://u:p@img.example/a.jpg"])
def test_other_image_urls_are_rejected(url):
    with pytest.raises(HTTPException) as exc:
        _https_only(_payload(url))
    assert exc.value.status_code == 422
