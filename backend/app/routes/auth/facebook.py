"""`GET /auth/facebook`: sign-in with Facebook."""

import hashlib
import hmac
from typing import Any, Final

from fastapi import APIRouter
from starlette.responses import Response

from app.core.context import Ctx
from app.core.oauth_client import OAuthError, OAuthProvider, answer_oauth, fetch_from_provider, get_oauth_settings
from app.settings import get_settings

router = APIRouter(tags=["auth"])

# Meta's Graph API, for every address of the flow; Django's META_GRAPH_API_VERSION is the same one, so move the two
# together: https://developers.facebook.com/docs/graph-api/changelog/versions/
_API_VERSION: Final = "v27.0"


async def _read_profile(provider: OAuthProvider, access_token: str) -> Any:
    # Meta's proof that a call with this token comes from the app's own server.
    proof = hmac.new(provider.client_secret.encode(), access_token.encode(), hashlib.sha256).hexdigest()
    profile = await fetch_from_provider(
        f"https://graph.facebook.com/{_API_VERSION}/me",
        query={"fields": "id,name", "access_token": access_token, "appsecret_proof": proof},
    )
    if not profile:
        raise OAuthError("could not get the Facebook user")
    return profile


def _facebook() -> OAuthProvider:
    settings = get_settings()
    return OAuthProvider(
        name="facebook",
        client_id=settings.oauth_facebook_client_id,
        client_secret=settings.oauth_facebook_client_secret,
        redirect_url=get_oauth_settings().oauth_facebook_redirect_url,
        authorization_url=f"https://www.facebook.com/{_API_VERSION}/dialog/oauth",
        token_url=f"https://graph.facebook.com/{_API_VERSION}/oauth/access_token",
        scope=("email", "public_profile"),
        read_profile=_read_profile,
    )


@router.get("/auth/facebook")
async def sign_in_with_facebook(ctx: Ctx) -> Response:
    return await answer_oauth(ctx, _facebook())
