"""The builder pages the storefront's own routes render (the templates), by page type.

A page type here belongs to its route and nowhere else: a STATIC route (`path`), the pages of every record of a kind
(`record`), or addresses no link can name (`preview`). Every other published layout is a custom page, served at
`/<pageType>` (`is_custom_page_slug`) and listed there by the sitemap. What a template's sections may be (its anchor
and the blocks it accepts) is the editor's and Django's to hold: the catalogue states it.
"""

from dataclasses import dataclass
from typing import Final, Literal

type LayoutRecordKind = Literal["product", "category", "blogPost", "blogCategory", "blogAuthor", "contentPage"]


@dataclass(frozen=True, slots=True, kw_only=True)
class LayoutTemplate:
    """A template of the storefront's own routes: exactly one of `path`, `record` and `preview` is set."""

    path: str | None = None
    record: LayoutRecordKind | None = None
    preview: str | None = None
    # Whether the route answers 404 until the store publishes the page. The others exist on every store.
    requires_layout: bool = False
    # What no button of the store's sections does on this page: the server leaves such a button out.
    refuses_actions: tuple[str, ...] = ()


STATIC_LAYOUT_ROUTES: Final[dict[str, LayoutTemplate]] = {
    "home": LayoutTemplate(path="/"),
    "products": LayoutTemplate(path="/products"),
    "products-category": LayoutTemplate(record="category"),
    "product": LayoutTemplate(record="product"),
    "search": LayoutTemplate(path="/search"),
    "blog": LayoutTemplate(path="/blog"),
    "blog-category": LayoutTemplate(record="blogCategory"),
    "blog-categories": LayoutTemplate(path="/blog/categories"),
    "blog-author": LayoutTemplate(record="blogAuthor"),
    "blog-post": LayoutTemplate(record="blogPost"),
    # Inside an article's text, where a section cannot be a neighbour of the anchor.
    "blog-post-middle": LayoutTemplate(record="blogPost"),
    "offers": LayoutTemplate(path="/offers"),
    "gift-cards": LayoutTemplate(path="/gift-cards"),
    "loyalty-program": LayoutTemplate(path="/loyalty-program"),
    "content-page": LayoutTemplate(record="contentPage"),
    "message": LayoutTemplate(preview="/newsletter/confirm/preview"),
    "cart": LayoutTemplate(preview="/_builder/template/cart"),
    # The cart stands still while an order is made of it: another line is another order to Django, so a second try
    # would no longer be answered with the first.
    "checkout": LayoutTemplate(preview="/_builder/template/checkout", refuses_actions=("addToCart", "addToFavourites")),
    "checkout-success": LayoutTemplate(preview="/_builder/template/checkout-success"),
    "account": LayoutTemplate(preview="/_builder/template/account"),
    "account-page": LayoutTemplate(preview="/_builder/template/account-page"),
    "sign-in": LayoutTemplate(preview="/_builder/template/sign-in"),
    "sign-up": LayoutTemplate(preview="/_builder/template/sign-up"),
    "not-found": LayoutTemplate(preview="/not-found"),
    "contact": LayoutTemplate(path="/contact"),
    "feedback": LayoutTemplate(path="/feedback"),
    "withdrawal": LayoutTemplate(path="/withdrawal"),
    "about": LayoutTemplate(path="/about", requires_layout=True),
    "vision": LayoutTemplate(path="/vision", requires_layout=True),
}

# Where a link to a template with no address of its own leads: the page its records are listed on. The store's texts
# are listed on none.
_RECORD_LISTS: Final[dict[str, str]] = {
    "product": "/products",
    "category": "/products",
    "blogPost": "/blog",
    "blogCategory": "/blog/categories",
    "blogAuthor": "/blog",
}


def is_static_layout_page_type(page_type: str) -> bool:
    return page_type in STATIC_LAYOUT_ROUTES


def layout_refuses_actions(page_type: str) -> tuple[str, ...]:
    """What no button of the store does on a page type."""
    route = STATIC_LAYOUT_ROUTES.get(page_type)
    return route.refuses_actions if route else ()


def static_layout_address(page_type: str) -> str | None:
    """Where a link to a page type leads: the route that renders it, or the page that lists a template's records.

    `None` where there is no such page: a text of the store, a message, an address nobody serves.
    """
    route = STATIC_LAYOUT_ROUTES[page_type]
    return route.path or _RECORD_LISTS.get(route.record or "")
