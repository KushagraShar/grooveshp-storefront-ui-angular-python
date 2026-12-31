"""Markdown for agents: a page asked for with `Accept: text/markdown` is answered with its `.md` twin, in one hop.

A redirect to `/<route>.md` would be right too, but most agents and any cache that keys by the URL alone do not follow
it.
"""

from typing import Final

from starlette.responses import Response

from app.core.context import RequestContext
from app.core.tenant_bypass import MARKDOWN_INTERNAL_HEADER

_SKIPPED_PREFIXES: Final = ("/_", "/api/", "/.well-known/", "/auth/", "/checkout/")


async def markdown_negotiation(ctx: RequestContext) -> Response | None:
    from app.gateway.internal import internal_get

    if "text/markdown" not in ctx.headers.get("accept", "") or ctx.header(MARKDOWN_INTERNAL_HEADER):
        return None
    if "." in ctx.path or ctx.path.startswith(_SKIPPED_PREFIXES):
        return None

    page = ctx.path.removesuffix("/")
    twin = await internal_get(ctx, f"{page}.md" if page else "/index.md", {MARKDOWN_INTERNAL_HEADER: "1"})
    if twin.status_code != 200 or not twin.body:
        return None
    return Response(
        twin.body,
        headers={
            "content-type": "text/markdown; charset=utf-8",
            "vary": "Accept",
            "cache-control": "public, max-age=300, stale-while-revalidate=3600",
        },
    )
