"""A finished page of the store, for the server's own readers of it (a page's `.md` twin)."""

from starlette.responses import Response

from app.core.context import RequestContext


async def render_page(ctx: RequestContext, path: str) -> Response:
    """The page at `path` (with its query) as an anonymous visitor of the store gets it: its HTML, or its redirect.

    Through the page cache like any visit, and never through markdown negotiation. Where the Angular server is down the
    page is the app without a rendered page.
    """
    from app.gateway.internal import internal_get

    return await internal_get(ctx, path, {"accept": "text/html"}, anonymous=True)
