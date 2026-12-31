"""Which slugs name a custom page: one the store made, served at `/<slug>`."""

import re
from typing import Any, Final, TypeGuard

from app.shared.i18n.locales import SUPPORTED_LOCALES
from app.shared.utils.static_layout_routes import STATIC_LAYOUT_ROUTES

# First path segments that something other than a custom page answers on a storefront host: the top-level pages, the
# server's own routes and the public directories, the locale prefixes, and the agent gateway's paths, which each
# store's ingress routes to the gateway before the storefront sees them.
_ROUTE_SEGMENTS: Final = (
    "about", "alerts", "account", "blog", "cart", "checkout", "contact", "cookies-policy", "email", "feedback",
    "gift-cards", "info", "loyalty-program", "newsletter", "offers", "privacy-policy", "products", "return-policy",
    "search", "terms-of-use", "vision", "withdrawal",
    "auth", "api",
    "img", "maps", "openapi", "platform-favicon", "screenshots",
    "acp", "chat", "feeds", "mcp",
    *SUPPORTED_LOCALES,
)  # fmt: skip

RESERVED_SEGMENTS: Final = frozenset((*_ROUTE_SEGMENTS, *STATIC_LAYOUT_ROUTES))

_CUSTOM_PAGE_SLUG: Final = re.compile(r"[a-z0-9-]+")


def is_custom_page_slug(slug: Any) -> TypeGuard[str]:
    """Whether `slug` is one lowercase-kebab segment that no route, locale, service or template already answers."""
    return isinstance(slug, str) and _CUSTOM_PAGE_SLUG.fullmatch(slug) is not None and slug not in RESERVED_SEGMENTS
