"""`www.` is no address of its own."""

from starlette.responses import Response

from app.core.context import RequestContext


async def www_redirect(ctx: RequestContext) -> Response | None:
    if not ctx.host.startswith("www."):
        return None
    return ctx.redirect(f"https://{ctx.host.removeprefix('www.')}{ctx.url}", 301)
