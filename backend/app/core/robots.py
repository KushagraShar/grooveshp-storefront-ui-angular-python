"""What search engines may do with a page, by its address (`X-Robots-Tag`)."""

from typing import Final

from app.shared.constants.builder_editor import BUILDER_EDITOR_ROUTE
from app.shared.i18n.locale_from_path import split_locale

INDEXED: Final = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
NOT_INDEXED: Final = "noindex, nofollow"

# What robots.txt keeps every crawler out of, by prefix: behind a sign-in, a visitor's own, or no page at all.
DISALLOWED_PATHS: Final = ("/account/", "/cart", "/checkout", "/api/")
# Pages a crawler may fetch and must not list: reached from an email, a visitor's own, or without a text of their own.
_NOT_INDEXED_PAGES: Final = (
    "/account",
    "/alerts/confirm",
    "/email/unsubscribe",
    "/feedback",
    "/gift-cards",
    "/newsletter/confirm",
    "/search",
    "/withdrawal",
    BUILDER_EDITOR_ROUTE,
)


def is_indexable_path(path: str) -> bool:
    _, route = split_locale(path)
    if route.startswith(DISALLOWED_PATHS):
        return False
    return not any(route == page or route.startswith(f"{page}/") for page in _NOT_INDEXED_PAGES)


def robots_rule_of(path: str) -> str:
    return INDEXED if is_indexable_path(path) else NOT_INDEXED
