"""A page of the storefront: out of the page cache, or rendered.

The keys are a contract with Django, whose cache management purges pages by them:
`nitro:routes:_:<path>.<hash>:host.<hash>:xdeviceclass.<hash>:xtenantepoch.<hash>`.
"""

import hashlib
from typing import Any, Final
from urllib.parse import unquote

from starlette.responses import Response

from app.builder.ai_surfaces import markdown_twin
from app.builder.document_purge import watch_builder_epoch
from app.core.cache_key import escape_key, vary_hash
from app.core.cached import CachePolicy, cached
from app.core.cached_route import CachedResponse, freeze_response, is_storable_response, replay_response
from app.core.context import RequestContext
from app.core.tenant import tenant_config_epoch
from app.gateway.ssr import RenderedPage, render_page
from app.shared.constants.degraded_render import DEGRADED_RENDER_HEADER
from app.shared.constants.prerender import CACHED_PAGE_VARIES, page_cache_ttl
from app.shared.utils.tracking_params import without_tracking_params

_PATH_IN_KEY: Final = 16


def _path_of_key(url: str) -> str:
    """The first word characters of the path, so a purge finds a page by its address, and a hash of all of it."""
    path = escape_key(unquote(url.partition("?")[0]))[:_PATH_IN_KEY] or "index"
    return f"{path}.{hashlib.sha256(url.encode()).hexdigest()[:20]}"


def route_cache_key(ctx: RequestContext, url: str, varies: tuple[str, ...]) -> str:
    """Where the answer of `url` is stored, by the store and whatever else its markup differs by."""
    values = {
        # Without the port a development server has in its Host: a purge names the store alone.
        "host": ctx.tenant_host,
        "x-device-class": ctx.device_class,
        "x-tenant-epoch": tenant_config_epoch(ctx.tenant_host),
    }
    parts = [f"{escape_key(name)}.{vary_hash(values[name])}" for name in sorted(varies)]
    suffix = ":HEAD" if ctx.method == "HEAD" else ""
    return f"nitro:routes:_:{':'.join([_path_of_key(url), *parts])}{suffix}.json"


def _is_storable_page(page: CachedResponse) -> bool:
    return not page.get("degraded") and is_storable_response(page)


def as_response(page: RenderedPage) -> Response:
    marker = {DEGRADED_RENDER_HEADER: "1"} if page.degraded else {}
    return Response(page.body, status_code=page.status, headers={**page.headers, **marker})


def _markdown_links(ctx: RequestContext) -> str | None:
    """The `Link` header that tells an agent of the page's `.md` twin and of `/llms.txt`, where the store has them."""
    twin = markdown_twin(ctx.tenant, ctx.path)
    if ctx.tenant is None or twin is None:
        return None
    store = f"https://{ctx.tenant['primaryDomain']}"
    query = f"?{ctx.raw_query}" if ctx.raw_query else ""
    return f'<{store}{twin}{query}>; rel="alternate"; type="text/markdown", <{store}/llms.txt>; rel="describedby"'


async def answer_page(ctx: RequestContext) -> Response:
    """The page at the request's address, for its visitor."""
    if ctx.method in ("GET", "HEAD"):
        if links := _markdown_links(ctx):
            ctx.response_headers["Link"] = links
        ttl = page_cache_ttl(ctx.path)
        if ttl is not None:
            # Without the ad tags in key and render alike: every click is one entry, and no click id reaches the next
            # visitor. The browser's address keeps them.
            return await _cached_page(ctx, without_tracking_params(ctx.url), ttl)
    return as_response(await render_page(ctx, ctx.url))


async def _cached_page(ctx: RequestContext, url: str, ttl: int) -> Response:
    shared = ctx.for_cached_route()

    async def render() -> CachedResponse:
        purged = await watch_builder_epoch(shared)
        page = await render_page(shared, url, anonymous=True)
        headers = dict(page.headers)
        if await purged():
            # A purge of the store landed while this rendered from the records it dropped: the answer goes to whoever
            # waits for it and is kept by nobody, or it would live for its whole freshness after the purge.
            headers["cache-control"] = "no-store"
        frozen: dict[str, Any] = freeze_response(page.status, headers, page.body, max_age=ttl, swr=True)
        return {**frozen, "degraded": True} if page.degraded else frozen

    key = route_cache_key(ctx, url, CACHED_PAGE_VARIES)
    page = await cached(key, CachePolicy(ttl, swr=True, is_storable=_is_storable_page), render)
    response = replay_response(ctx, page, ttl)
    if page.get("degraded"):
        response.headers[DEGRADED_RENDER_HEADER] = "1"
    return response
