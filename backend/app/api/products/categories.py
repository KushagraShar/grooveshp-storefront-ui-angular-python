"""The product categories."""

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
from app.core.validation import router_params, validated_query
from app.schemas.django import (
    ListAllProductCategoryResponse,
    ListProductCategoryResponse,
    RetrieveProductCategoryPath,
    RetrieveProductCategoryResponse,
)
from app.schemas.products import ProductCategoriesQuery
from app.settings import get_settings

router = APIRouter()

# Categories change rarely.
_MAX_AGE = 60 * 60
_STALE_MAX_AGE = 60 * 60 * 24


@router.get("/api/products/categories")
@cached_route(
    name="ProductCategoryViewSet",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    # Any extra parameter is forwarded and changes the answer, so the key covers the whole query,
    # not a list of names, or two different requests would share one entry.
    key=lambda ctx: tenant_cache_key(ctx, f"categories:{canonical_query(ctx)}"),
)
async def list_categories(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    query = await validated_query(ctx, ProductCategoriesQuery)
    if query.get("idIn"):
        # Django's filter reads the ids as `id__in`.
        query["id__in"] = query.pop("idIn")
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/category",
        query=query,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductCategoryResponse)


@router.get("/api/products/categories/all")
@cached_route(
    name="ProductCategoryAll",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, "product-categories-all"),
)
async def list_all_categories(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/product/category/all")
    return parse_data_as(response, ListAllProductCategoryResponse)


@router.get("/api/products/categories/{id}")
@cached_route(
    name="ProductCategoryDetail",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-category:{ctx.path_params['id']}"),
)
async def get_category(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    params = await router_params(ctx, RetrieveProductCategoryPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/category/{params['id']}",
        headers=create_headers(ctx),
    )
    return parse_data_as(response, RetrieveProductCategoryResponse)
