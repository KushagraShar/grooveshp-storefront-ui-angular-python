"""The store's public settings."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.schemas.django import ApiV1SettingsPublicRetrieveResponse
from app.settings import get_settings

router = APIRouter()


@router.get("/api/settings/public")
@cached_route(
    name="settingsPublic",
    # A minute, so that a switch turned off (the chat, for one) is off soon. Django then answers once a minute per
    # store instead of once per setting and render, which is the load that saturated the storefront under crawlers.
    max_age=60,
    stale_max_age=60 * 10,
    key=lambda ctx: tenant_cache_key(ctx, "settings:public"),
)
async def get_public_settings(ctx: Ctx) -> Any:
    """Every public setting in one answer: the only read of settings a page makes."""
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/settings/public")
    return parse_data_as(response, ApiV1SettingsPublicRetrieveResponse)
