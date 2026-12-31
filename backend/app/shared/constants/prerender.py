"""Which pages are cached and replayed across visitors, for how long, and what their keys vary on.

What makes any entry here safe is that the page is rendered for nobody: the render is handed no cookie and no session,
and what is the visitor's own appears after the page has started in the browser. A cached response cannot carry a
per-request CSP nonce either, so these pages keep the nonce-free policy (`app/middleware/csp.py`).

An entry stays in the storage for `CACHE_STORAGE_TTL_SECONDS` (`REDIS_TTL`) and is served stale from the end of its
freshness until then, so every freshness below must be shorter than that.
"""

from typing import Final

from app.shared.constants.builder_editor import BUILDER_PRIVATE_ROUTE
from app.shared.i18n.locale_from_path import localized_path, split_locale
from app.shared.i18n.locales import DEFAULT_LOCALE, SUPPORTED_LOCALES
from app.shared.utils.custom_page_slug import is_custom_page_slug

# Half of what the storage keeps, so the last good sitemap stands in for 12 more hours when a rebuild fails.
SITEMAP_SWR_TTL: Final = 60 * 60 * 12

# What a cached page's key varies on besides its address: the store, the device class its markup depends on, and the
# store's tenant-config epoch, so a page made from features a purge has since changed is not served again.
CACHED_PAGE_VARIES: Final = ("host", "x-device-class", "x-tenant-epoch")
SITEMAP_VARIES: Final = ("host", "x-tenant-epoch")

_PRERENDERED_SWR_TTL: Final = 3600
_BLOG_SWR_TTL: Final = 600
_CONTENT_SWR_TTL: Final = 600
# Prices and stock. Django's cache surfaces purge these pages on an edit, so this only bounds what a purge missed.
_CATALOG_SWR_TTL: Final = 300

# The brand pages of every store: cached per host, never built ahead, or one store's name would be on all of them.
PRERENDERED_ROUTES: Final = (
    "/about",
    "/contact",
    "/privacy-policy",
    "/terms-of-use",
    "/cookies-policy",
    "/return-policy",
    "/vision",
)

# Exact addresses and how long each is fresh, in seconds.
SWR_ROUTE_RULES: Final[dict[str, int]] = {
    **dict.fromkeys(PRERENDERED_ROUTES, _PRERENDERED_SWR_TTL),
    "/": 300,
    "/offers": _CATALOG_SWR_TTL,
    # The programme's rules; the visitor's own points are in the account pages.
    "/loyalty-program": 600,
    "/blog": _BLOG_SWR_TTL,
    "/products": _CATALOG_SWR_TTL,
}

# Families of addresses, by the prefix they are under.
SWR_ROUTE_PREFIXES: Final[dict[str, int]] = {
    "/blog": _BLOG_SWR_TTL,
    "/products": _CATALOG_SWR_TTL,
    # The merchant's own texts. There is no page at `/info` itself.
    "/info": _CONTENT_SWR_TTL,
    # The private pages as the page editor previews them: cached for the cached render's sake, which is handed no
    # cookie, so that nobody is behind them. Never at the edge or in a browser (`is_builder_canvas_response`).
    BUILDER_PRIVATE_ROUTE: _CATALOG_SWR_TTL,
}

_CUSTOM_PAGE_SWR_TTL: Final = _CONTENT_SWR_TTL


def with_locale_prefixes(route: str) -> list[str]:
    """A route and its counterpart under every prefixed locale: `/products`, `/en/products`."""
    return [route, *(localized_path(locale, route) for locale in SUPPORTED_LOCALES if locale != DEFAULT_LOCALE)]


def _clean_route(path: str) -> str:
    """`path` as the lists above name it: without its locale and a closing slash.

    Only a non-default prefix is taken off: `/el/...` is no page of the store.
    """
    locale, route = split_locale(path)
    return (path.rstrip("/") or "/") if locale == DEFAULT_LOCALE else route


def page_cache_ttl(path: str) -> int | None:
    """How long the page at `path` is fresh in the page cache, in seconds; `None` for one rendered per request.

    A custom page is one the merchant made, at `/<slug>`: which slugs exist is the store's data, so it is known by
    being no other route's.
    """
    route = _clean_route(path)
    if (exact := SWR_ROUTE_RULES.get(route)) is not None:
        return exact
    for prefix, ttl in SWR_ROUTE_PREFIXES.items():
        if route == prefix or route.startswith(f"{prefix}/"):
            return ttl
    segments = [segment for segment in route.split("/") if segment]
    return _CUSTOM_PAGE_SWR_TTL if len(segments) == 1 and is_custom_page_slug(segments[0]) else None


def is_cached_ssr_route(path: str) -> bool:
    """Whether the page at `path` is served from the page cache and so replayed across visitors."""
    return page_cache_ttl(path) is not None
