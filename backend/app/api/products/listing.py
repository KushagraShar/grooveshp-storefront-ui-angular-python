"""The product list."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.raw_query import canonical_query
from app.core.store_feature import require_store_feature
from app.core.validation import validated_query
from app.schemas.django import ListProductQuery, ListProductResponse
from app.settings import get_settings

router = APIRouter()


@router.get("/api/products")
@cached_route(
    name="ProductViewSet",
    # Sort- and filter-sensitive: never stale (a stale entry can show the wrong order after a
    # backend change). Identical queries are cached for load relief and read afresh on expiry.
    max_age=300,
    swr=False,
    key=lambda ctx: tenant_cache_key(ctx, f"products:{canonical_query(ctx)}"),
)
async def list_products(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    query = await validated_query(ctx, ListProductQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product",
        query=query,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductResponse)
