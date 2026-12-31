"""The private pages of a store as the page editor shows them, on sample data with no visitor behind them.

Each is at an address of its own, `/_builder/template/<key>`, an alias of the real page. The server draws it as a
cached page, so the render is handed no cookie, and refuses to draw it any other way.
"""

import re
from typing import Final

from app.shared.constants.builder_editor import BUILDER_PRIVATE_ROUTE
from app.shared.i18n.locale_from_path import split_locale

# Each key with the page's own address: what holds of that page by its path holds of its preview.
PRIVATE_PAGES: Final = {
    "cart": "/cart",
    "checkout": "/checkout",
    "checkout-success": "/checkout/success",
    "account": "/account",
    # The orders stand for every page of the account but the overview.
    "account-page": "/account/orders",
    "sign-in": "/account/login",
    "sign-up": "/account/signup",
}


def private_preview_path(name: str) -> str | None:
    """Where the editor previews the private page of a template's name, without a locale prefix."""
    return f"{BUILDER_PRIVATE_ROUTE}/{name}" if name in PRIVATE_PAGES else None


def private_preview_of(path: str) -> str | None:
    """The private page a path (with or without its query) previews, in any language; `None` for any other address."""
    _, route = split_locale(re.split(r"[?#]", path, maxsplit=1)[0])
    if not route.startswith(f"{BUILDER_PRIVATE_ROUTE}/"):
        return None
    key = route[len(BUILDER_PRIVATE_ROUTE) + 1 :]
    return key if key in PRIVATE_PAGES else None
