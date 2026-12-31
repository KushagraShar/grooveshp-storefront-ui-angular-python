"""The product search: Django's Meilisearch endpoint, with the listing's filters and facets."""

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
from app.schemas.django import ApiV1SearchProductRetrieveQuery, ProductMeiliSearchResponse
from app.settings import get_settings

router = APIRouter()

_DEFAULT_LIMIT = "20"
_DEFAULT_OFFSET = "0"
_DEFAULT_FACETS = "category,effective_price,likes_count,view_count,attribute_values"

# The storefront's name -> the name Django reads. Sent whenever the shopper sent them, a zero price
# floor included. ``sidebarFacets`` also answers the filter column's counts and ranges in the same
# response; ``scopeCategory`` scopes the price range only.
_FILTERS_AS_SENT = {
    "priceMin": "price_min",
    "priceMax": "price_max",
    "likesMin": "likes_min",
    "viewsMin": "views_min",
    "inStock": "in_stock",
    "onOffer": "on_offer",
    "sidebarFacets": "sidebar_facets",
    "scopeCategory": "scope_category",
}
# Dropped when empty. Django's search view reads ``attributeValues`` in camelCase.
_FILTERS_UNLESS_EMPTY = {
    "categories": "categories",
    "brands": "brands",
    "sort": "sort",
    "attributeValues": "attributeValues",
}
# Every filter the route forwards, and the default it has when it is not sent.
_KEY_PARTS = (
    ("attributeValues", ""),
    ("brands", ""),
    ("categories", ""),
    ("facets", ""),
    ("inStock", ""),
    ("languageCode", ""),
    ("likesMin", ""),
    ("limit", _DEFAULT_LIMIT),
    ("offset", _DEFAULT_OFFSET),
    ("onOffer", ""),
    ("priceMax", ""),
    ("priceMin", ""),
    ("query", ""),
    ("scopeCategory", ""),
    ("sidebarFacets", ""),
    ("sort", ""),
    ("viewsMin", ""),
)


def _cache_key(ctx: RequestContext) -> str:
    parts = ":".join(raw_param(ctx, name) or default for name, default in _KEY_PARTS)
    return tenant_cache_key(ctx, f"search:products:{parts}")


def _django_query(query: dict[str, Any]) -> dict[str, Any]:
    return {
        "query": query.get("query") or "",
        "language_code": query.get("languageCode"),
        "limit": query.get("limit") or _DEFAULT_LIMIT,
        "offset": query.get("offset") or _DEFAULT_OFFSET,
        "facets": query.get("facets") or _DEFAULT_FACETS,
        **{sent: query[name] for name, sent in _FILTERS_AS_SENT.items() if name in query},
        **{sent: query[name] for name, sent in _FILTERS_UNLESS_EMPTY.items() if query.get(name)},
    }


@router.get("/api/products/search")
@cached_route(
    name="SearchProductViewSet",
    # Never stale: a stale entry can surface the wrong order after a backend change (a sort fix, for
    # one) until it revalidates. A minute, since Meilisearch is near-real-time.
    max_age=60,
    swr=False,
    key=_cache_key,
)
async def search_products(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    query = await validated_query(ctx, ApiV1SearchProductRetrieveQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/search/product",
        query=_django_query(query),
    )
    answer = parse_data_as(response, ProductMeiliSearchResponse)
    ctx.log.set(search={"query": query.get("query"), "resultCount": len(answer.get("results") or [])})
    return answer
