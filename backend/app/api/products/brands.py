"""The store's brands."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.schemas.django import ListAllBrandResponse
from app.settings import get_settings

router = APIRouter()


@router.get("/api/products/brands/all")
@cached_route(
    name="ProductBrandAll",
    max_age=60 * 60,  # brands rarely change
    stale_max_age=60 * 60 * 24,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, "product-brands-all"),
)
async def list_all_brands(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/product/brand/all")
    return parse_data_as(response, ListAllBrandResponse)
