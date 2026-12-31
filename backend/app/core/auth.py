"""The two-token model of a signed-in shopper: allauth's session token and Django's access token.

Both live in the sealed session on this server and go to Django only; the browser never gets one.
"""

from collections.abc import Mapping
from typing import Any

from app.core.backend_fetch import backend_fetch
from app.core.client_identity import client_identity_headers
from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.locale import request_locale
from app.core.log import log
from app.core.parser import parse_data_as
from app.core.tenant_host import request_tenant_host
from app.core.user_session import get_user_session, read_user_session, request_has_session, write_user_session
from app.schemas import django
from app.settings import get_settings

__all__ = [
    "create_headers",
    "fetch_user_data",
    "get_all_auth_access_token",
    "get_all_auth_headers",
    "process_all_auth_session",
    "read_user_session",
    "request_has_session",
    "require_all_auth_access_token",
    "require_user_session",
    "store_all_auth_tokens",
]


def create_headers(
    ctx: RequestContext, session_token: str | None = None, access_token: str | None = None
) -> dict[str, str]:
    """The headers of a call to Django with a shopper's tokens.

    The scheme is the site's public one, not only the request's own: `api_base_url` is an in-cluster address, and
    whenever the scheme reads as http Django redirects to the public https host, out of the cluster.
    """
    public_scheme = "http" if get_settings().public_base_url.startswith("http://") else "https"
    headers = {
        "Content-Type": "application/json",
        "X-Forwarded-Proto": "https" if ctx.protocol == "https" else public_scheme,
        "X-Forwarded-Host": request_tenant_host(ctx),
    }
    if session_token:
        headers["X-Session-Token"] = session_token
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    return {**headers, **client_identity_headers(ctx), "X-Language": request_locale(ctx)}


async def process_all_auth_session(ctx: RequestContext, response: Mapping[str, Any]) -> None:
    """Keep what an allauth answer says of the session: its tokens, and the account once signed in."""
    from app.core.marketing_opt_out import forget_marketing_opt_out
    from app.core.referral import forget_referral_code

    meta = response.get("meta") or {}
    session_token, access_token = meta.get("session_token"), meta.get("access_token")
    if (session_token or access_token) and not await store_all_auth_tokens(
        ctx, session_token=session_token, access_token=access_token
    ):
        return
    signed_in = (response.get("status") == 200 and access_token) or meta.get("is_authenticated")
    if (response.get("data") or {}).get("user") and signed_in:
        # An invitation or a refusal of marketing email kept for a signup has no further use: the request that signed
        # in has already carried them to Django.
        forget_referral_code(ctx)
        forget_marketing_opt_out(ctx)
        await fetch_user_data(ctx, response)


async def store_all_auth_tokens(
    ctx: RequestContext, *, session_token: str | None = None, access_token: str | None = None
) -> bool:
    """Store the tokens an allauth answer brought; one it left out stays. Whether they were stored.

    A request that did something (never a `GET`) and got new tokens for it signed the shopper in, or moved their
    session on, so a new generation starts.
    """
    secure = (await read_user_session(ctx)).get("secure") or {}
    is_new = (session_token is not None and session_token != secure.get("sessionToken")) or (
        access_token is not None and access_token != secure.get("accessToken")
    )

    def with_tokens(session: dict[str, Any]) -> dict[str, Any]:
        held = session.get("secure") or {}
        tokens = {
            "sessionToken": session_token if session_token is not None else held.get("sessionToken"),
            "accessToken": access_token if access_token is not None else held.get("accessToken"),
        }
        return {**session, "secure": {name: value for name, value in tokens.items() if value is not None}}

    return await write_user_session(ctx, with_tokens, starts=is_new and ctx.method != "GET")


async def get_all_auth_headers(ctx: RequestContext) -> dict[str, str]:
    secure = (await read_user_session(ctx)).get("secure") or {}
    return create_headers(ctx, secure.get("sessionToken"), secure.get("accessToken"))


async def require_user_session(ctx: RequestContext) -> dict[str, Any]:
    """The session of a signed-in shopper, or a 401."""
    session = await get_user_session(ctx)
    if not session.get("user"):
        raise HttpError(401, "Unauthorized")
    return session


async def require_all_auth_access_token(ctx: RequestContext) -> str:
    access_token = ((await require_user_session(ctx)).get("secure") or {}).get("accessToken")
    if not access_token:
        raise HttpError(401, status_text="Access token required")
    return access_token


async def get_all_auth_access_token(ctx: RequestContext) -> str | None:
    """The access token of whoever asks a route that a guest may ask too: `None` says a guest, and nothing else.

    A signed-in shopper whose session lost its token is a 401: without one Django takes them for a guest, and answers
    with a guest's empty cart.
    """
    session = await read_user_session(ctx)
    if session.get("user"):
        return await require_all_auth_access_token(ctx)
    return (session.get("secure") or {}).get("accessToken")


async def fetch_user_data(ctx: RequestContext, response: Mapping[str, Any]) -> dict[str, Any]:
    """Read the account that signed in and keep it in the session."""
    meta = response.get("meta") or {}
    token = meta.get("access_token")
    if meta.get("is_authenticated") and not token:
        headers = await get_all_auth_headers(ctx)
    else:
        headers = {
            "X-Forwarded-Proto": ctx.protocol,
            "X-Forwarded-Host": request_tenant_host(ctx),
            "X-Language": request_locale(ctx),
            **({"Authorization": f"Bearer {token}"} if token else {}),
        }
    account = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/user/account/{response['data']['user']['id']}", headers=headers
    )
    user = parse_data_as(account, django.UserDetails)
    # The account whole, never merged into the one before: no stale field outlives it.
    if not await write_user_session(ctx, lambda session: {**session, "user": user}):
        log.debug("auth", "The session moved on while the account was read")
    return user
