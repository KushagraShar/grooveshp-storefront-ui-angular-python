"""Which of the storefront's own pages have a trail (home, then where the page stands) at their top."""

from typing import Final

from app.shared.utils.static_layout_routes import is_static_layout_page_type

# The page types whose body draws no trail, or one that is the page's own, in every design ...
_NO_TRAIL: Final = frozenset({
    "home", "message", "not-found", "blog-post-middle", "checkout", "checkout-success", "account", "account-page",
    "sign-in", "sign-up",
})  # fmt: skip
# ... and in one alone.
_NO_TRAIL_IN: Final = {"webside": frozenset({"products-category", "offers", "gift-cards"})}


def page_has_trail(name: str, design: str | None) -> bool:
    """Whether the page `name` has a trail in the design `design` (a tenant schema)."""
    return (
        is_static_layout_page_type(name)
        and name not in _NO_TRAIL
        and name not in _NO_TRAIL_IN.get(design or "", frozenset())
    )
