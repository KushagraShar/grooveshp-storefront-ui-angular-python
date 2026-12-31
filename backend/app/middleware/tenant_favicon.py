"""The old favicon paths, which browsers ask for unprompted: the store's own icon, never another store's.

The platform's brand files live under `/platform-favicon/`, linked only by its own storefront. The platform and a host
that names no store are sent there, a branded store's visitor to its icon, and one without an icon gets a 404, so the
browser shows its own.
"""

from typing import Final

from starlette.responses import Response

from app.core.context import RequestContext
from app.core.request_tenant import request_tenant_result
from app.core.tenant import is_platform_tenant_config

_PLATFORM_ICONS: Final = "/platform-favicon/"
_EXACT: Final = ("/favicon.ico", "/favicon.png", "/logo.svg")
_PREFIX: Final = "/favicon/"


async def tenant_favicon(ctx: RequestContext) -> Response | None:
    if ctx.path in _EXACT:
        platform_target = _PLATFORM_ICONS + ctx.path.removeprefix("/")
    elif ctx.path.startswith(_PREFIX):
        platform_target = _PLATFORM_ICONS + ctx.path.removeprefix(_PREFIX)
    else:
        return None

    # Short, unlike the files themselves: a new icon must not wait out a year.
    headers = {"cache-control": "public, max-age=3600"}
    result = await request_tenant_result(ctx)
    if result.config is None or is_platform_tenant_config(result.config):
        target = platform_target
    else:
        target = result.config.get("faviconUrl") or ""
    if not target:
        return Response(status_code=404, headers=headers)
    response = ctx.redirect(target, 302)
    response.headers.update(headers)
    return response
