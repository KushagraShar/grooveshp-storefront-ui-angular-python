"""The language of the page the visitor is on, on `ctx.locale`.

A page carries it in its path; an `/api` call in `X-Language`, which the app sets to the page's. Either way it is
clamped to what the store serves. No cookie, `Accept-Language` or `?locale=`: the URL is the truth.
"""

from starlette.responses import Response

from app.core.context import RequestContext
from app.core.locale import page_locale


async def locale(ctx: RequestContext) -> Response | None:
    if not ctx.path.startswith("/_ipx"):
        ctx.locale = page_locale(ctx.path, ctx.header("x-language"), ctx.tenant)
    return None
