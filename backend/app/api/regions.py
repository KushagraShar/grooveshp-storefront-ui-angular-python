"""The regions of a country, for the address forms."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.query_cache_key import query_cache_key
from app.core.validation import validated_query
from app.schemas.django import ListRegionQuery, ListRegionResponse
from app.settings import get_settings

router = APIRouter()

# Django's largest page. The forms offer every region a country has, and its default of 12 left out two of Greece's.
_WHOLE_LIST = 100


@router.get("/api/regions")
@cached_route(
    name="RegionViewSet",
    # A merchant reorders the regions, so the list is not static.
    max_age=60 * 5,
    stale_max_age=60 * 30,
    key=lambda ctx: tenant_cache_key(ctx, f"regions:{query_cache_key(ctx, ListRegionQuery)}"),
)
async def list_regions(ctx: Ctx) -> Any:
    query = await validated_query(ctx, ListRegionQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/region",
        query={**query, "pageSize": _WHOLE_LIST},
    )
    return parse_data_as(response, ListRegionResponse)
