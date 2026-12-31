"""Suggestions for a surface with no seed product (the empty cart), or for a BASKET of them (the cart's products).

The engine answers either without knowing who asks, so one body serves every viewer, under the name Django's
`recommendations` surface purges. What is per viewer, the wholesale prices, is applied in the browser.
"""

import re
from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_query
from app.schemas.django import ApiV1RecommendationsRetrieveResponse
from app.schemas.recommendations import SEEDS_PATTERN, StoreRecommendationsQuery
from app.settings import get_settings

router = APIRouter()

_SEEDS = re.compile(SEEDS_PATTERN)


def _canonical_seeds(seeds: str) -> str:
    """Sorted and without doubles, so two carts of the same products share one entry."""
    return ",".join(sorted(set(seeds.split(",")), key=int))


def _cache_key(ctx: RequestContext) -> str:
    seeds = ctx.query.get("seeds")
    if not isinstance(seeds, str):
        seeds_key = "none"
    else:
        # A list the route refuses (a 400, never cached) keys no real entry.
        seeds_key = _canonical_seeds(seeds) if _SEEDS.fullmatch(seeds) else "invalid"
    surface, limit = (ctx.query.get(name, "default") for name in ("surface", "limit"))
    return tenant_cache_key(ctx, f"recommendations:store:{request_locale(ctx)}:{surface}:{limit}:{seeds_key}")


@router.get("/api/recommendations")
@cached_route(name="productRecommendations", max_age=300, stale_max_age=60 * 30, key=_cache_key)
async def list_recommendations(ctx: Ctx) -> Any:
    """How many seeds are too many is Django's to say, as is the 400 for a surface that needs one."""
    require_store_feature(ctx, "productSuggestions")
    query = await validated_query(ctx, StoreRecommendationsQuery)
    if "seeds" in query:
        query["seeds"] = _canonical_seeds(query["seeds"])
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/recommendations", query=query)
    return parse_data_as(response, ApiV1RecommendationsRetrieveResponse)
