"""The OAuth 2 authorization-code flow of a social provider, as `nuxt-auth-utils` ran it for the source.

One address serves both halves. Without a `code` it sends the browser to the provider with a random `state`, kept in
a cookie; with one it checks that state, exchanges the code for tokens and reads the profile, which proves that the
provider takes the token.
"""

import base64
import secrets
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any, Final
from urllib.parse import urlsplit

from pydantic_settings import BaseSettings
from starlette.responses import Response

from app.core.backend_fetch import backend_fetch_for, with_query
from app.core.context import RequestContext
from app.core.error import FetchError, HttpError
from app.core.oauth import (
    capture_oauth_process,
    read_and_clear_oauth_process,
    redirect_oauth_error,
    store_oauth_tokens_and_redirect,
)
from app.core.social_provider import require_social_provider
from app.settings import Settings

STATE_COOKIE: Final = "nuxt-auth-state"
_STATE_MAX_AGE: Final = 60 * 10


class OAuthSettings(BaseSettings):
    """The settings only this flow reads, under the names `nuxt-auth-utils` gave them."""

    model_config = Settings.model_config

    app_url: str = ""
    """The public origin of the storefront. Empty: the one the request was served on, which each store has its own."""
    auth_trust_forwarded_host: bool = False
    """Whether a proxy that rewrites `Host` names the public one in `X-Forwarded-Host`."""
    oauth_facebook_redirect_url: str = ""
    oauth_google_redirect_url: str = ""


@lru_cache
def get_oauth_settings() -> OAuthSettings:
    return OAuthSettings()


class OAuthError(Exception):
    """The provider refused the sign-in, or its answer cannot be trusted."""


@dataclass(frozen=True, slots=True)
class OAuthProvider:
    """One provider's addresses and credentials."""

    name: str
    client_id: str
    client_secret: str
    redirect_url: str
    authorization_url: str
    token_url: str
    scope: tuple[str, ...]
    read_profile: Callable[["OAuthProvider", str], Awaitable[Any]]
    """Reads the signed-in person with an access token; raises when the provider does not take it."""
    authorization_params: Mapping[str, str] = field(default_factory=dict)


async def fetch_from_provider(url: str, **call: Any) -> Any:
    """A call to a provider. Its failure is ours to answer: the address in its message can hold a secret."""
    try:
        return await backend_fetch_for("")(url, **call)
    except FetchError as error:
        raise HttpError(error.status or 500, status_text="Social sign-in failed") from None


async def answer_oauth(ctx: RequestContext, provider: OAuthProvider) -> Response:
    """Both halves of the flow, for a store that offers the provider (else a 404)."""
    await require_social_provider(ctx, provider.name)
    capture_oauth_process(ctx)
    try:
        if not provider.client_id or not provider.client_secret:
            raise OAuthError("the client id or secret is not set")
        if error := ctx.query.get("error"):
            raise OAuthError(str(ctx.query.get("error_description") or error))
        if not ctx.query.get("code"):
            return _redirect_to_provider(ctx, provider)
        tokens = await _exchange_code(ctx, provider)
    except OAuthError as error:
        ctx.log.warn("auth", f"{provider.name} login failed: {error}")
        return redirect_oauth_error(ctx, provider.name)
    return await store_oauth_tokens_and_redirect(
        ctx, provider.name, tokens, provider.client_id, read_and_clear_oauth_process(ctx)
    )


def _redirect_to_provider(ctx: RequestContext, provider: OAuthProvider) -> Response:
    state = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode().rstrip("=")
    ctx.set_cookie(STATE_COOKIE, state, max_age=_STATE_MAX_AGE, http_only=True, same_site="lax")
    params = {
        **provider.authorization_params,
        "client_id": provider.client_id,
        "redirect_uri": _redirect_url(ctx, provider),
        "scope": " ".join(provider.scope),
        "state": state,
    }
    return ctx.redirect(with_query(provider.authorization_url, params))


async def _exchange_code(ctx: RequestContext, provider: OAuthProvider) -> dict[str, Any]:
    state = ctx.cookie(STATE_COOKIE)
    ctx.delete_cookie(STATE_COOKIE)
    if not state or ctx.query.get("state") != state:
        raise OAuthError("state mismatch")

    tokens = await _request_tokens(
        provider,
        {
            "grant_type": "authorization_code",
            "code": ctx.query["code"],
            "client_id": provider.client_id,
            "client_secret": provider.client_secret,
            "redirect_uri": _redirect_url(ctx, provider),
        },
    )
    await provider.read_profile(provider, tokens["access_token"])
    return tokens


async def _request_tokens(provider: OAuthProvider, form: Mapping[str, Any]) -> dict[str, Any]:
    try:
        answer = await backend_fetch_for("")(provider.token_url, method="POST", form=form)
    except FetchError as error:
        # A 4xx that says why is the provider's refusal of the code; anything else is a fault.
        if not (error.status and error.status < 500 and isinstance(error.data, dict) and error.data.get("error")):
            raise HttpError(error.status or 500, status_text="Social sign-in failed") from None
        answer = error.data
    if not isinstance(answer, dict) or not answer.get("access_token"):
        raise OAuthError(_reason_of(answer))
    return answer


def _reason_of(answer: Any) -> str:
    """Why a provider refused: Google says it in `error_description`, Meta in `error.message`."""
    if not isinstance(answer, dict):
        return "Unknown error"
    error = answer.get("error")
    nested = error.get("message") if isinstance(error, dict) else None
    return str(answer.get("error_description") or nested or error or "Unknown error")


def _redirect_url(ctx: RequestContext, provider: OAuthProvider) -> str:
    """Where the provider sends the browser back: this route, on the public origin. It must be the same both times."""
    if provider.redirect_url:
        return provider.redirect_url
    settings = get_oauth_settings()
    if settings.app_url:
        parts = urlsplit(settings.app_url)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            raise HttpError(500, f'Invalid app URL "{settings.app_url}": set APP_URL to an absolute http(s) URL')
        return f"{parts.scheme}://{parts.netloc}{ctx.path}"
    forwarded = (ctx.header("x-forwarded-host") or "").partition(",")[0].strip()
    host = forwarded if settings.auth_trust_forwarded_host and forwarded else ctx.host
    return f"{ctx.protocol}://{host}{ctx.path}"
