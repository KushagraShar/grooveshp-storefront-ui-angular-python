"""The IndexNow key file: `/<key>.txt` holding the key, which proves that the host's store sent the URLs.

A step and not a route: a route named after a variable would match every path of the site's root. The key is empty
unless the store turned IndexNow on, and any other `.txt` goes on to the page's 404.
"""

from starlette.responses import PlainTextResponse, Response

from app.core.context import RequestContext


async def indexnow_key(ctx: RequestContext) -> Response | None:
    key = ctx.tenant.get("indexnowKey") if ctx.tenant else None
    return PlainTextResponse(key) if key and ctx.path == f"/{key}.txt" else None
