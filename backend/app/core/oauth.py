"""What the storefront keeps of a social sign-in, and where it goes from here.

The provider's tokens go in the sealed session, never in an address: the callback page asks this server for them once
and hands them to allauth.
"""

from collections.abc import Mapping
from typing import Any, Final, Literal

from starlette.responses import Response

from app.core.backend_fetch import with_query
from app.core.context import RequestContext
from app.core.user_session import write_user_session

type OAuthProcess = Literal["login", "connect"]

OAUTH_PROCESS_COOKIE: Final = "oauth_process"
_OAUTH_PROCESS_MAX_AGE: Final = 60 * 5
_CALLBACK_PAGE: Final = "/account/provider/callback"


def _oauth_process_of(value: object) -> OAuthProcess:
    """The process a value names, by allauth's own enum; anything else (absent, forged, mangled) is a sign-in."""
    return "connect" if value == "connect" else "login"


def capture_oauth_process(ctx: RequestContext) -> None:
    """Remember what the shopper came for, until the provider sends them back (with a `code` or an `error`)."""
    if ctx.query.get("code") or ctx.query.get("error"):
        return
    ctx.set_cookie(
        OAUTH_PROCESS_COOKIE,
        _oauth_process_of(ctx.query.get("process")),
        max_age=_OAUTH_PROCESS_MAX_AGE,
        http_only=True,
        same_site="lax",
    )


def read_and_clear_oauth_process(ctx: RequestContext) -> OAuthProcess:
    """The process remembered for this sign-in, checked like the query it came from.

    The cookie is httpOnly and set here, but a client (or a sibling subdomain's cookie on the parent domain) can send
    any value.
    """
    process = _oauth_process_of(ctx.cookie(OAUTH_PROCESS_COOKIE))
    ctx.delete_cookie(OAUTH_PROCESS_COOKIE)
    return process


async def store_oauth_tokens_and_redirect(
    ctx: RequestContext,
    provider: str,
    tokens: Mapping[str, Any],
    client_id: str,
    oauth_process: OAuthProcess,
) -> Response:
    """Keep the provider's tokens in the session, beside what it holds, and send the browser to the callback page.

    A signed-in shopper running `process=connect` to add a provider keeps their own tokens.
    """
    oauth_params = {
        "provider": provider,
        "access_token": tokens.get("access_token"),
        "id_token": tokens.get("id_token"),
        "client_id": client_id or None,
        "process": oauth_process,
    }
    known = {name: value for name, value in oauth_params.items() if value is not None}
    stored = await write_user_session(
        ctx,
        lambda session: {**session, "secure": {**(session.get("secure") or {}), "oauthParams": known}},
        starts=True,
    )
    # The shopper has signed in or out elsewhere since: this sign-in is off.
    if not stored:
        return redirect_oauth_error(ctx, provider)
    return ctx.redirect(with_query(_CALLBACK_PAGE, {"provider": provider, "process": oauth_process}))


def redirect_oauth_error(ctx: RequestContext, provider: str) -> Response:
    ctx.delete_cookie(OAUTH_PROCESS_COOKIE)
    return ctx.redirect(with_query(_CALLBACK_PAGE, {"provider": provider, "error": "oauth_error"}))
