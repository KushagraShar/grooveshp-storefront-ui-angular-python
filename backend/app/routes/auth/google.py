"""`GET /auth/google`: sign-in with Google."""

from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.oauth_client import OAuthProvider, answer_oauth, fetch_from_provider, get_oauth_settings
from app.settings import get_settings

router = APIRouter(tags=["auth"])


async def _read_profile(_provider: OAuthProvider, access_token: str) -> Any:
    return await fetch_from_provider("https://www.googleapis.com/oauth2/v3/userinfo", headers=bearer(access_token))


def _google() -> OAuthProvider:
    settings = get_settings()
    return OAuthProvider(
        name="google",
        client_id=settings.oauth_google_client_id,
        client_secret=settings.oauth_google_client_secret,
        redirect_url=get_oauth_settings().oauth_google_redirect_url,
        authorization_url="https://accounts.google.com/o/oauth2/v2/auth",
        token_url="https://oauth2.googleapis.com/token",
        scope=("email", "openid", "profile"),
        read_profile=_read_profile,
        authorization_params={"response_type": "code"},
    )


@router.get("/auth/google")
async def sign_in_with_google(ctx: Ctx) -> Response:
    return await answer_oauth(ctx, _google())
