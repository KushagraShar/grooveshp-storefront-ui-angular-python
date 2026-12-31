"""The ways to pay a store offers."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.raw_query import query_json
from app.core.validation import validated_query
from app.schemas.django import ListPayWayQuery, ListPayWayResponse
from app.settings import get_settings

router = APIRouter()


@router.get("/api/pay-way")
@cached_route(
    name="PayWayViewSet",
    # Five minutes: a method the merchant switches off has to disappear in a reasonable time.
    max_age=60 * 5,
    stale_max_age=60 * 30,
    key=lambda ctx: tenant_cache_key(ctx, f"pay-way:{query_json(ctx)}"),
)
async def list_pay_ways(ctx: Ctx) -> Any:
    query = await validated_query(ctx, ListPayWayQuery)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/pay_way", query=query)
    return parse_data_as(response, ListPayWayResponse)
