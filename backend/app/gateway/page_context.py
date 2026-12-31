"""What the storefront app starts from: the store, the language, the visitor.

The Angular server gets it with the page it is to render (`x-storefront-context`), a browser that has no rendered page
from `GET /api/_context`.
"""

import base64
from typing import Any, Final

import orjson

from app.core.build_id import build_id
from app.core.context import RequestContext
from app.core.robots import robots_rule_of
from app.core.user_session import read_user_session
from app.gateway.public_config import public_config

COLOR_MODE_COOKIE: Final = "nuxt-color-mode"
_COLOR_MODES: Final = ("light", "dark", "system")


async def public_session(ctx: RequestContext) -> dict[str, Any]:
    """The visitor's session as the browser may know it, without the tokens. None is created."""
    session = await read_user_session(ctx)
    return {name: value for name, value in session.items() if name != "secure"}


def _color_mode(ctx: RequestContext) -> str:
    chosen = ctx.cookie(COLOR_MODE_COOKIE)
    return chosen if chosen in _COLOR_MODES else "system"


async def page_context(
    ctx: RequestContext, path: str, *, anonymous: bool = False, error: dict[str, Any] | None = None
) -> dict[str, Any]:
    """The context of the page at `path`. `anonymous`: one that is cached and replayed, so it must know nobody.

    `error`: the page shows this failure instead of its address.
    """
    return {
        "tenant": ctx.tenant,
        "tenantHost": ctx.tenant_host,
        "origin": ctx.origin,
        "locale": ctx.locale,
        "deviceClass": ctx.device_class,
        "anonymous": anonymous,
        "session": {} if anonymous else await public_session(ctx),
        "colorMode": "system" if anonymous else _color_mode(ctx),
        "nonce": getattr(ctx.state, "csp_nonce", None),
        "requestId": ctx.request_id,
        "buildId": build_id(),
        "arrivedAt": ctx.began_at,
        "publicConfig": public_config(),
        # For the page's `<meta name="robots">`, which says what its `X-Robots-Tag` does.
        "robots": robots_rule_of(path),
        "error": error,
    }


def encode_context(context: dict[str, Any]) -> str:
    """As a header carries it: base64url of its JSON, without padding."""
    return base64.urlsafe_b64encode(orjson.dumps(context)).decode().rstrip("=")
