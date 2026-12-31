"""What is decided by an address alone, before anything looks at the store: moved addresses and cached documents."""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Final

from starlette.responses import Response

from app.core.cached import CachePolicy, cached
from app.core.cached_route import CachedResponse, freeze_response, is_storable_response, replay_response
from app.core.context import RequestContext
from app.gateway.pages import route_cache_key
from app.shared.constants.feeds import NEWS_SITEMAP_CACHE_SECONDS, NEWS_SITEMAP_PATH
from app.shared.constants.prerender import SITEMAP_SWR_TTL, SITEMAP_VARIES, with_locale_prefixes
from app.shared.utils.static_layout_routes import STATIC_LAYOUT_ROUTES, static_layout_address

_SITEMAP_PATH: Final = "/sitemap.xml"


def _moved_addresses() -> dict[str, str]:
    """The addresses that lead elsewhere for good (301)."""
    # The sitemap's layout of before, still in crawlers' link graphs.
    moved = {"/sitemap_index.xml": _SITEMAP_PATH, "/__sitemap__/el-GR.xml": _SITEMAP_PATH}
    # A page type that a route of its own renders, asked for at its own name: `/home` once drew a second homepage.
    for page_type in STATIC_LAYOUT_ROUTES:
        address = static_layout_address(page_type)
        if address is not None and address != f"/{page_type}":
            moved |= zip(with_locale_prefixes(f"/{page_type}"), with_locale_prefixes(address), strict=True)
    return moved


_MOVED: Final = _moved_addresses()


def moved_address(ctx: RequestContext) -> Response | None:
    target = _MOVED.get(ctx.path.rstrip("/") or "/")
    if target is None:
        return None
    return ctx.redirect(f"{target}?{ctx.raw_query}" if ctx.raw_query else target, 301)


@dataclass(frozen=True, slots=True)
class CachedDocument:
    """A document of the server's own that is kept like a page."""

    max_age: int
    swr: bool


CACHED_DOCUMENTS: Final = {
    # Served stale while a rebuild fails, until the storage drops it.
    _SITEMAP_PATH: CachedDocument(SITEMAP_SWR_TTL, swr=True),
    # Never stale: an article leaves it two days after it was published, with no purge to say so.
    NEWS_SITEMAP_PATH: CachedDocument(NEWS_SITEMAP_CACHE_SECONDS, swr=False),
}


async def answer_cached_document(
    ctx: RequestContext, rule: CachedDocument, build: Callable[[RequestContext], Awaitable[Response]]
) -> Response:
    """The document at the request's address, built by `build` when no fresh one is kept."""
    shared = ctx.for_cached_route()

    async def resolve() -> CachedResponse:
        answer = await build(shared)
        return freeze_response(
            answer.status_code,
            {**dict(answer.headers), **dict(shared.response_headers)},
            bytes(answer.body).decode(),
            max_age=rule.max_age,
            swr=rule.swr,
        )

    key = route_cache_key(ctx, ctx.url, SITEMAP_VARIES)
    document = await cached(key, CachePolicy(rule.max_age, rule.swr, is_storable_response), resolve)
    return replay_response(ctx, document, rule.max_age)
