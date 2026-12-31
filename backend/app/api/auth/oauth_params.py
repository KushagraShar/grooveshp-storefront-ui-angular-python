"""Hands the provider's tokens, kept in the sealed session, to the OAuth callback page: exactly once."""

from typing import Any

from fastapi import APIRouter

from app.core.context import Ctx
from app.core.exceptions import HttpError
from app.core.user_session import read_user_session, write_user_session

router = APIRouter(prefix="/api/auth/oauth-params", tags=["auth"])


def _without_oauth_params(session: dict[str, Any]) -> dict[str, Any]:
    secure = session.get("secure") or {}
    return {**session, "secure": {name: value for name, value in secure.items() if name != "oauthParams"}}


@router.get("")
async def take_oauth_params(ctx: Ctx) -> Any:
    oauth_params = ((await read_user_session(ctx)).get("secure") or {}).get("oauthParams")
    # Read once: they go with this answer, or not at all.
    if not oauth_params or not await write_user_session(ctx, _without_oauth_params, starts=True):
        raise HttpError(404, status_text="No OAuth params found")
    return oauth_params
