"""Where a record of the store is served, before the locale prefix: the one place that writes these routes.

The address a feed or the sitemap lists and the address a link of the page builder resolves to both come from here.
"""

from collections.abc import Mapping
from typing import Final

from app.shared.utils.legal_pages import LEGAL_ROUTE_BY_SLUG
from app.shared.utils.static_layout_routes import (
    LayoutRecordKind,
    is_static_layout_page_type,
    static_layout_address,
)

# The routes each kind of record a template is drawn for is served under, before its id; a legal page's is its whole
# address (`content_page_path`).
RECORD_ROUTES: Final[Mapping[LayoutRecordKind, tuple[str, ...]]] = {
    "product": ("/products",),
    "category": ("/products/category",),
    "blogPost": ("/blog/post",),
    "blogCategory": ("/blog/category",),
    "blogAuthor": ("/blog/author",),
    "contentPage": ("/info", *LEGAL_ROUTE_BY_SLUG.values()),
}


def product_path(record_id: int, slug: str) -> str:
    return f"/products/{record_id}/{slug}"


def category_path(record_id: int, slug: str) -> str:
    return f"/products/category/{record_id}/{slug}"


def blog_post_path(record_id: int, slug: str) -> str:
    return f"/blog/post/{record_id}/{slug}"


def blog_category_path(record_id: int, slug: str) -> str:
    return f"/blog/category/{record_id}/{slug}"


def page_path(page_type: str) -> str | None:
    """A page of the store by its page type: the route that renders it, or a custom page at `/<page_type>`.

    A template the page of every record draws leads to the list of them, and one no page lists leads nowhere (`None`).
    """
    return static_layout_address(page_type) if is_static_layout_page_type(page_type) else f"/{page_type}"


def content_page_path(slug: str) -> str:
    """A content page by slug. A legal page is served at its own route: `/info/<slug>` would only redirect to it."""
    return LEGAL_ROUTE_BY_SLUG.get(slug) or f"/info/{slug}"
