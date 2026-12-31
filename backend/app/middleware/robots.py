"""What a search engine may do with the answer, on every address but `/api` and `robots.txt` itself."""

from starlette.responses import Response

from app.core.context import RequestContext
from app.core.robots import robots_rule_of


async def robots(ctx: RequestContext) -> Response | None:
    if ctx.path != "/robots.txt" and not ctx.path.startswith("/api"):
        ctx.response_headers["X-Robots-Tag"] = robots_rule_of(ctx.path)
    return None
