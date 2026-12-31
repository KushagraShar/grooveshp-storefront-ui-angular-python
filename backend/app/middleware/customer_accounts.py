"""A store with customer accounts off has no sign-in, no account and no identity provider.

Django answers 404 on all of them and refuses a credential issued before the switch, so the storefront answers the same
404 itself. The session route answers every visitor as a guest, and a session that still holds a signed-in shopper
loses them on the next page the browser loads: a page's own answer is the one the browser keeps a cookie from. The cart
is none of it: it has a cookie of its own.
"""

from typing import Final

from starlette.responses import JSONResponse, Response

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.user_session import end_user_session
from app.shared.utils.store_feature import store_feature_on

# Matched on a segment boundary: the allauth proxy, the OAuth hand-off, the account's own routes, and the metadata that
# points agents at the store's identity provider (RFC 9728).
_CUSTOMER_ACCOUNT_PATHS: Final = (
    "/api/_allauth",
    "/api/auth",
    "/auth",
    "/api/user",
    "/api/notification/user",
    "/api/websocket/user",
    "/api/subscriptions/user",
    "/.well-known/oauth-protected-resource",
)
_SESSION_ROUTE: Final = "/api/_auth/session"


def _is_page_request(ctx: RequestContext) -> bool:
    """A page the browser itself loads: not the app's `/api`, not an asset."""
    return ctx.method == "GET" and not ctx.path.startswith("/api/") and "text/html" in ctx.headers.get("accept", "")


def _is_customer_account_path(path: str) -> bool:
    return any(path == prefix or path.startswith(f"{prefix}/") for prefix in _CUSTOMER_ACCOUNT_PATHS)


async def customer_accounts(ctx: RequestContext) -> Response | None:
    if ctx.tenant is None or store_feature_on(ctx.tenant, "customerAccounts"):
        return None
    if ctx.path == _SESSION_ROUTE and ctx.method == "GET":
        return JSONResponse({})
    if _is_page_request(ctx):
        await end_user_session(ctx, "expired")
    if _is_customer_account_path(ctx.path):
        raise HttpError(404, status_text="Not Found")
    return None
