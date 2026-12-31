"""Who may keep an answer: the edge (Cloudflare), a browser, or nobody.

Only a page served from the page cache may be kept at the edge: it was rendered for nobody, carries no nonce and is
replayed to every visitor already. Every other page says `private`, and the edge's rule, which makes storefront pages
eligible and follows the origin's headers, stores none of them.

The edge's directive travels in `Cloudflare-CDN-Cache-Control`, which Cloudflare takes off, so browsers get their own:
`no-cache`, they revalidate against the edge, and a deploy never leaves one holding HTML whose scripts are gone. It is
not `s-maxage`, which would switch off the edge's stale-while-revalidate. `Cache-Tag` is the purge handle, and its names
are a contract with Django (`src/core/cache/edge.py`): one tag for every page, one per store.
"""

import re
from collections.abc import Mapping
from typing import Final

from starlette.datastructures import MutableHeaders

from app.core.context import RequestContext
from app.shared.constants.feeds import NEWS_SITEMAP_PATH
from app.shared.constants.http import ORIGIN_ONLY_CACHE_HEADERS
from app.shared.constants.prerender import is_cached_ssr_route
from app.shared.utils.builder_editor import has_builder_canvas_marker
from app.shared.utils.private_preview import private_preview_of

EDGE_CACHE_TAG: Final = "storefront-html"
# Fresh at the edge for a minute, served stale for up to a day while it refreshes.
EDGE_CACHE_CONTROL: Final = "max-age=60, stale-while-revalidate=86400"
# Out of every shared cache, and off the browser's disk.
PRIVATE_CACHE_CONTROL: Final = "private, no-store"

_EDGE_CACHEABLE_TYPES: Final = ("text/html", "application/json")
_SHARED_MAX_AGE: Final = re.compile(r"(?:^|[\s,])s-maxage=\d+")


def edge_cache_tenant_tag(schema_name: str) -> str:
    return f"{EDGE_CACHE_TAG}-{schema_name}"


def edge_cache_tags(schema_name: str) -> str:
    """The `Cache-Tag` of a store's response: both tags Django purges by."""
    return f"{EDGE_CACHE_TAG},{edge_cache_tenant_tag(schema_name)}"


def edge_cache_headers(schema_name: str) -> dict[str, str]:
    """What lets the edge keep a store's answer and Django purge it. A feed, the same for everyone, sets them itself."""
    return {
        "cache-control": "no-cache",
        "cloudflare-cdn-cache-control": EDGE_CACHE_CONTROL,
        "cache-tag": edge_cache_tags(schema_name),
    }


def is_builder_canvas_response(ctx: RequestContext) -> bool:
    """Whether this answers for a page as the editor's preview: never kept, whatever its status and whoever asked.

    Only a staff member's request may be framed; a copy kept from anyone's would answer the next with the wrong framing.
    """
    return has_builder_canvas_marker(ctx.url) or private_preview_of(ctx.path) is not None


def is_edge_cacheable_response(ctx: RequestContext, status: int, headers: Mapping[str, str]) -> bool:
    if status not in (200, 304) or ctx.tenant is None:
        return False
    # A cookie is one visitor's, and an edge rule that ignores the origin's headers would store it with the page.
    if "set-cookie" in headers or ctx.response_cookies():
        return False
    # `s-maxage` is how the page cache marks what it made or replayed.
    if not _SHARED_MAX_AGE.search(headers.get("cache-control", "")) or not is_cached_ssr_route(ctx.path):
        return False
    return status == 304 or headers.get("content-type", "").startswith(_EDGE_CACHEABLE_TYPES)


def _is_news_sitemap_response(ctx: RequestContext, status: int) -> bool:
    """A post leaves the news sitemap by growing old, which no purge announces, so no copy but ours may exist."""
    return ctx.path == NEWS_SITEMAP_PATH and status in (200, 304)


def is_private_page_response(status: int, headers: Mapping[str, str]) -> bool:
    """A page rendered for one visitor, and an error on any route. Redirects and revalidations keep their headers."""
    if 300 <= status < 400:
        return False
    return status >= 400 or headers.get("content-type", "").startswith("text/html")


def is_private_api_response(ctx: RequestContext, status: int, headers: Mapping[str, str]) -> bool:
    """An `/api` answer that states no caching of its own, and every error of one.

    Without a `Cache-Control` a browser may keep a 404 or a 410 and replay it without asking: a phone once replayed the
    410 of a session that had expired two days earlier on every sign-in.
    """
    if ctx.path != "/api" and not ctx.path.startswith("/api/"):
        return False
    return not 300 <= status < 400 and (status >= 400 or "cache-control" not in headers)


def apply_cache_headers(ctx: RequestContext, status: int, headers: MutableHeaders, *, degraded: bool = False) -> None:
    """Settle who may keep a finished GET or HEAD answer, by the rules above."""
    if ctx.method not in ("GET", "HEAD"):
        return
    if degraded or is_builder_canvas_response(ctx):
        headers["cache-control"] = PRIVATE_CACHE_CONTROL
    elif is_edge_cacheable_response(ctx, status, headers):
        assert ctx.tenant is not None
        headers.update(edge_cache_headers(ctx.tenant["schemaName"]))
    elif _is_news_sitemap_response(ctx, status):
        headers.update({name.lower(): value for name, value in ORIGIN_ONLY_CACHE_HEADERS.items()})
    elif is_private_page_response(status, headers) or is_private_api_response(ctx, status, headers):
        headers["cache-control"] = PRIVATE_CACHE_CONTROL
