"""The storefront routes a tenant may have switched off, and the one rule that says whether one is serving.

Each of these pages decides for itself whether to render or answer 404. This table is that decision written down once,
so the sitemap and the menus cannot advertise a page that is a 404. The rule is Django's: a route serves when
`TenantConfig.features` says its features are on.
"""

from collections.abc import Collection, Mapping
from typing import Any, Final

from app.shared.i18n.locale_from_path import split_locale
from app.shared.utils.private_preview import PRIVATE_PAGES, private_preview_path
from app.shared.utils.store_feature import store_feature_on

# Paths without a locale prefix, each with the store features it needs, all of them on.
_PAGES: Final[dict[str, tuple[str, ...]]] = {
    "/loyalty-program": ("loyalty",),
    "/offers": ("promotions",),
    # Gift cards are bought from the catalogue.
    "/gift-cards": ("giftCards", "catalogue"),
    # No customer accounts, no account area: sign-in, sign-up and every signed-in page under it.
    "/account": ("customerAccounts",),
    "/account/gift-cards": ("giftCards", "catalogue"),
    "/products": ("catalogue",),
    "/feedback": ("feedback",),
    "/blog": ("blog",),
    "/blog/categories": ("blog",),
    # Search lists the catalogue: no catalogue, no page.
    "/search": ("catalogue",),
    "/cart": ("cart",),
    "/checkout": ("cart",),
    "/account/favourites/products": ("favourites",),
    "/account/favourites/posts": ("favourites", "blog"),
    "/account/loyalty": ("loyalty",),
    "/account/reviews": ("accountReviews",),
    "/account/subscriptions": ("newsletter",),
    "/account/business": ("wholesale",),
}


def _is_under(path: str, prefix: str) -> bool:
    return path == prefix or path.startswith(f"{prefix}/")


def _features_at(path: str, routes: Mapping[str, tuple[str, ...]]) -> tuple[str, ...]:
    """The features the pages of `routes` that `path` lies under need, all of them on."""
    needed = [feature for route, features in routes.items() if _is_under(path, route) for feature in features]
    return tuple(dict.fromkeys(needed))


# Every gated route: the pages, and the previews of the private ones, which are not there when their page is not.
FEATURE_GATED_ROUTES: Final[dict[str, tuple[str, ...]]] = {
    **_PAGES,
    **{f"{private_preview_path(key)}": _features_at(address, _PAGES) for key, address in PRIVATE_PAGES.items()},
}


def blocked_feature_paths(tenant: Mapping[str, Any] | None) -> frozenset[str]:
    """The paths that are NOT serving for a tenant."""
    return frozenset(
        path
        for path, features in FEATURE_GATED_ROUTES.items()
        if not all(store_feature_on(tenant, feature) for feature in features)
    )


def is_feature_path_blocked(path: str, blocked: Collection[str]) -> bool:
    """Whether a link's path, in any language, lands on a blocked route or below one (on a segment boundary)."""
    _, route = split_locale(path)
    return any(_is_under(route, prefix) for prefix in blocked)
