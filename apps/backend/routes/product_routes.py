import uuid
from urllib.parse import urlsplit

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from catalog.similar import MAX_CANDIDATES, rank_similar
from database.pg import get_pg_session
from events.recorder import log_listing
from repositories import Conflict, InvalidDraft, NotFound
from repositories.hybrid import distance_cutoff, embed_query, hybrid_search
from repositories import products as repo
from repositories.products import ProductInput, VariantFilter, VariantInput
from schemas.product_schema import (
    ProductCreateSchema,
    ProductListResponse,
    ProductResponseSchema,
    ProductStatusUpdateSchema,
    VariantStockUpdateSchema,
)
from security.admin_auth import require_admin
from utils.colour_vocabulary import normalize
from utils.pagination import decode_cursor, encode_cursor


router = APIRouter(prefix="/products", tags=["Products"])
search_router = APIRouter(prefix="/v1/search", tags=["Search"])
admin_router = APIRouter(
    prefix="/admin",
    dependencies=[Depends(require_admin)],
)


def _uuid(value: str) -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid identifier") from exc


def _after(cursor: str | None):
    if not cursor:
        return None
    try:
        return decode_cursor(cursor)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid cursor") from exc


def _https_only(payload: ProductCreateSchema) -> None:
    """Image URLs end up in <img>/next/image: only absolute https URLs are accepted from admin input (no javascript:, data:, http:)."""
    urls = [payload.cover_image_url, *payload.images, *(v.image_url for v in payload.variants)]
    for url in urls:
        parts = urlsplit(url)
        if parts.scheme != "https" or not parts.hostname or parts.username is not None:
            raise HTTPException(status_code=422, detail="Image URLs must be absolute https URLs")


def _to_input(payload: ProductCreateSchema) -> ProductInput:
    _https_only(payload)
    return ProductInput(
        slug=payload.slug, name=payload.name, cover_image_url=payload.cover_image_url, images=list(payload.images),
        main_description=payload.main_description, category=payload.category.value, price=payload.price,
        currency=payload.currency, material=payload.material, sizing=payload.sizing, weight=payload.weight,
        item_number=payload.item_number, status=payload.status.value,
        variants=[VariantInput(id=v.id, name=v.name, color=v.color, size=v.size, image_url=v.image_url,
                               price=v.price, currency=v.currency, stock=v.stock, description=v.description)
                  for v in payload.variants],
    )


def _page(page) -> dict:
    return {"items": page.items, "next_cursor": encode_cursor(*page.next_after) if page.next_after else None}


def _http(exc: Exception) -> HTTPException:
    """Repository errors keep the API's established status codes and wording."""
    if isinstance(exc, NotFound):
        return HTTPException(status_code=404, detail=str(exc))
    if isinstance(exc, Conflict):
        return HTTPException(status_code=409, detail=str(exc))
    return HTTPException(status_code=422, detail=str(exc))


async def _public_list(request, background, limit, cursor, q, session, variant=None):
    q = (q or "").strip()[:100] or None
    page = await repo.list_products(session, public=True, limit=limit, after=_after(cursor), q=q, **({"variant": variant} if variant else {}))
    # Best effort and after the response: an event failure never affects the catalogue.
    background.add_task(log_listing, request, limit=limit, paged=bool(cursor),
                        product_ids=[str(item.id) for item in page.items])
    return _page(page)


@router.get("/", response_model=ProductListResponse)
async def get_products(
    request: Request,
    background: BackgroundTasks,
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
    session: AsyncSession = Depends(get_pg_session),
):
    return await _public_list(request, background, limit, cursor, None, session)


@search_router.get("", response_model=ProductListResponse)
async def search_products(
    request: Request,
    background: BackgroundTasks,
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
    q: str | None = None,
    colour: str | None = None,
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    in_stock: bool = False,
    session: AsyncSession = Depends(get_pg_session),
):
    """Same live-published catalogue as GET /products/ plus `q`, under the M1 /v1/search contract path.
    colour/min_price/max_price/in_stock are ANDed on a single purchasable variant of each product."""
    canonical = None
    if colour is not None:
        canonical = normalize(colour)
        if canonical is None:
            raise HTTPException(status_code=422, detail="Unknown colour")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=422, detail="min_price exceeds max_price")
    variant = VariantFilter(canonical, min_price, max_price, in_stock)
    has_filter = canonical or min_price is not None or max_price is not None or in_stock
    text = (q or "").strip()[:100]
    embedding = await embed_query(text) if text else None
    if embedding is not None:  # semantic ranking only when configured; same filters, same response shape
        try:
            page = await hybrid_search(session, q=text, limit=limit, cursor=cursor, variant=variant if has_filter else None, embedding=embedding,
                                       max_distance=distance_cutoff(text))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid cursor") from exc
        background.add_task(log_listing, request, limit=limit, paged=bool(cursor), product_ids=[str(item.id) for item in page.items])
        return {"items": page.items, "next_cursor": page.next_cursor}
    return await _public_list(request, background, limit, cursor, q, session, variant if has_filter else None)


@router.get("/slug/{slug}", response_model=ProductResponseSchema)
async def get_product_by_slug(slug: str, session: AsyncSession = Depends(get_pg_session)):
    product = await repo.get_public_product_by_slug(session, slug)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/slug/{slug}/similar", response_model=list[ProductResponseSchema])
async def get_similar_products(slug: str, limit: int = Query(default=4, ge=1, le=12), session: AsyncSession = Depends(get_pg_session)):
    """Deterministic "more like this": same category ranked by shared colours and material. Read-only, no model."""
    product = await repo.get_public_product_by_slug(session, slug)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return rank_similar(product, await repo.similar_candidates(session, product, MAX_CANDIDATES), limit)


@admin_router.post("/", response_model=ProductResponseSchema, status_code=201)
async def create_product(payload: ProductCreateSchema, session: AsyncSession = Depends(get_pg_session)):
    try:
        async with session.begin():
            return await repo.create_product(session, _to_input(payload))
    except (Conflict, InvalidDraft) as exc:
        raise _http(exc) from exc


@admin_router.get("/", response_model=ProductListResponse)
async def get_all_products(
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
    session: AsyncSession = Depends(get_pg_session),
):
    return _page(await repo.list_products(session, public=False, limit=limit, after=_after(cursor)))


@admin_router.get("/{product_id}", response_model=ProductResponseSchema)
async def get_product(product_id: str, session: AsyncSession = Depends(get_pg_session)):
    product = await repo.get_product(session, _uuid(product_id))
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@admin_router.put("/{product_id}", response_model=ProductResponseSchema)
async def update_product(
    product_id: str,
    payload: ProductCreateSchema,
    session: AsyncSession = Depends(get_pg_session),
):
    try:
        async with session.begin():
            return await repo.replace_product(session, _uuid(product_id), _to_input(payload))
    except (NotFound, Conflict, InvalidDraft) as exc:
        raise _http(exc) from exc


@admin_router.patch("/{product_id}/status", response_model=ProductResponseSchema)
async def update_product_status(
    product_id: str,
    payload: ProductStatusUpdateSchema,
    session: AsyncSession = Depends(get_pg_session),
):
    try:
        async with session.begin():
            return await repo.set_status(session, _uuid(product_id), payload.status.value)
    except (NotFound, Conflict) as exc:
        raise _http(exc) from exc


@admin_router.patch("/{product_id}/stock", response_model=ProductResponseSchema)
async def update_variant_stock(
    product_id: str,
    payload: VariantStockUpdateSchema,
    session: AsyncSession = Depends(get_pg_session),
):
    try:
        async with session.begin():
            return await repo.set_variant_stock(session, _uuid(product_id), payload.variant_id, payload.stock)
    except (NotFound, InvalidDraft) as exc:
        raise _http(exc) from exc


@admin_router.delete("/{product_id}", response_model=ProductResponseSchema)
async def archive_product(product_id: str, session: AsyncSession = Depends(get_pg_session)):
    try:
        async with session.begin():
            return await repo.archive_product(session, _uuid(product_id))
    except NotFound as exc:
        raise _http(exc) from exc


router.include_router(admin_router)
