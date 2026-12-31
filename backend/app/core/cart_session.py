"""The cart's cookie, apart from the shopper's session.

A cart is read and changed all the time and each answer sends its cookie back: in the session it carried the shopper of
when the request began along, and a slow cart signed them in or out again. The value is only a key: Django matches it
to a guest's cart, never to an account's.
"""

import re
from typing import Any, Final

from app.core.auth import get_all_auth_access_token
from app.core.context import RequestContext
from app.core.locale import request_locale
from app.core.tenant_host import request_tenant_host
from app.core.user_session import session_moved_meanwhile

CART_COOKIE: Final = "cart-id"
_CART_COOKIE_MAX_AGE: Final = 60 * 60 * 24 * 30
# Checked here too, so a corrupt cookie is not echoed into every outbound request.
_UUID_RE: Final = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.IGNORECASE)


def _valid_uuid(value: object) -> str | None:
    return value if isinstance(value, str) and _UUID_RE.match(value) else None


async def get_cart_session(ctx: RequestContext) -> dict[str, str]:
    """The visitor's cart, `{"cartId": ...}`: the one written earlier in this request, else the browser's; or `{}`."""
    written = ctx.written_cookie(CART_COOKIE)
    cart_id = _valid_uuid(ctx.cookie(CART_COOKIE) if written is None else written)
    return {"cartId": cart_id} if cart_id else {}


async def update_cart_session(ctx: RequestContext, cart_id: str | None) -> None:
    if cart_id is None:
        ctx.delete_cookie(CART_COOKIE)
        return
    if not _valid_uuid(cart_id):
        return
    # The cart of the shopper before: theirs went with their session.
    if await session_moved_meanwhile(ctx):
        return
    ctx.set_cookie(CART_COOKIE, cart_id, http_only=True, same_site="lax", max_age=_CART_COOKIE_MAX_AGE)


async def get_cart_identity_headers(ctx: RequestContext) -> dict[str, str]:
    """What names the visitor's cart to Django: the guest cart's UUID and the shopper's access token, whichever it has.

    Empty for a visitor with neither. A sign-in that lost its token is a 401 (`get_all_auth_access_token`).
    """
    cart_id = (await get_cart_session(ctx)).get("cartId")
    access_token = await get_all_auth_access_token(ctx)
    return {
        **({"X-Cart-Id": cart_id} if cart_id else {}),
        **({"Authorization": f"Bearer {access_token}"} if access_token else {}),
    }


async def get_cart_headers(ctx: RequestContext) -> dict[str, str]:
    return {
        "X-Forwarded-Proto": ctx.protocol,
        "X-Forwarded-Host": request_tenant_host(ctx),
        "X-Language": request_locale(ctx),
        **await get_cart_identity_headers(ctx),
    }


async def handle_cart_response(ctx: RequestContext, response: Any) -> None:
    """Keep the cart Django answered with."""
    cart_id = _valid_uuid(response.get("uuid")) if isinstance(response, dict) else None
    if cart_id:
        await update_cart_session(ctx, cart_id)


async def clear_cart_session(ctx: RequestContext) -> None:
    await update_cart_session(ctx, None)
