"""The product attributes and their values: what the listing's attribute filters are made of."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.parser import parse_data_as
from app.core.raw_query import raw_param
from app.core.store_feature import require_store_feature
from app.core.validation import validated_query
from app.schemas.django import ListAttributeResponse, ListAttributeValueResponse
from app.schemas.products import AttributesQuery
from app.settings import get_settings
from app.shared.i18n.locales import DEFAULT_LOCALE

router = APIRouter()

# Attributes change rarely.
_MAX_AGE = 60 * 5
_STALE_MAX_AGE = 60 * 60

# One page that should hold every attribute, and every value, of most catalogues.
_ATTRIBUTES_PAGE_SIZE = 100
_VALUES_PAGE_SIZE = 500


def _language_key(ctx: RequestContext) -> str:
    return raw_param(ctx, "languageCode") or DEFAULT_LOCALE


async def _list_active(ctx: RequestContext, path: str, page_size: int) -> Any:
    require_store_feature(ctx, "catalogue")
    query = await validated_query(ctx, AttributesQuery)
    return await backend_fetch(ctx)(
        f"{get_settings().api_base_url}{path}",
        query={
            "language_code": query.get("languageCode") or DEFAULT_LOCALE,
            "active": True,
            "page_size": page_size,
        },
    )


@router.get("/api/products/attributes")
@cached_route(
    name="ProductAttributeViewSet",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-attributes:{_language_key(ctx)}"),
)
async def list_attributes(ctx: Ctx) -> Any:
    """The active attributes with their values, grouped by type."""
    response = await _list_active(ctx, "/product/attribute", _ATTRIBUTES_PAGE_SIZE)
    return parse_data_as(response, ListAttributeResponse)


@router.get("/api/products/attributes/values")
@cached_route(
    name="ProductAttributeValueViewSet",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-attribute-values:{_language_key(ctx)}"),
)
async def list_attribute_values(ctx: Ctx) -> Any:
    """Every active attribute value, for the filters and for looking a name up."""
    response = await _list_active(ctx, "/product/attribute/value", _VALUES_PAGE_SIZE)
    return parse_data_as(response, ListAttributeValueResponse)
