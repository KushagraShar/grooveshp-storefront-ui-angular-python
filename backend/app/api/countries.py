"""The countries, for the address forms and the store's delivery area."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.query_cache_key import query_cache_key
from app.core.validation import validated_query
from app.schemas.django import Country, ListCountryQuery, ListCountryResponse
from app.settings import get_settings

router = APIRouter()

# Django's largest page: a filtered list (the countries a store delivers to) comes whole, where its default is 12.
_WHOLE_LIST = 100


@router.get("/api/countries")
@cached_route(
    name="CountryViewSet",
    # A merchant reorders the countries, so the list is not static.
    max_age=60 * 5,
    stale_max_age=60 * 30,
    key=lambda ctx: tenant_cache_key(ctx, f"countries:{query_cache_key(ctx, ListCountryQuery)}"),
)
async def list_countries(ctx: Ctx) -> Any:
    query = await validated_query(ctx, ListCountryQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/country",
        query={**query, "pageSize": _WHOLE_LIST},
    )
    # Only without pages does the WHOLE list (about 250) come in one answer: a bare array, wrapped for its readers.
    if query.get("pagination") == "false":
        results = parse_data_as(response, list[Country])
        return {"count": len(results), "results": results}
    return parse_data_as(response, ListCountryResponse)
