"""allauth's public configuration, which every page needs to draw its sign-in options."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth
from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.error import FetchError, handle_all_auth_error, is_all_auth_error
from app.core.parser import parse_data_as
from app.core.user_session import end_user_session
from app.schemas import allauth
from app.settings import get_settings

router = APIRouter(prefix="/api/_allauth/app/v1/config", tags=["allauth"])


async def _retry_without_session(ctx: RequestContext, error: Exception) -> Any:
    """An expired session (410) must not take the public config down: drop it and ask again as nobody."""
    if not (isinstance(error, FetchError) and is_all_auth_error(error) and error.data["status"] == 410):
        return await handle_all_auth_error(ctx, error)

    ctx.log.info("auth", "Config: expired session (410), clearing and retrying without auth")
    await end_user_session(ctx, "expired")
    try:
        response = await backend_fetch(ctx)(
            f"{get_settings().django_url}/_allauth/app/v1/config", headers=create_headers(ctx)
        )
        return parse_data_as(response, allauth.GetAllauthAppV1ConfigResponse)
    except Exception as retry_error:
        return await handle_all_auth_error(ctx, retry_error)


@router.get("")
@all_auth_handler(_retry_without_session)
async def get_config(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, "/config")
    return parse_data_as(response, allauth.GetAllauthAppV1ConfigResponse)
