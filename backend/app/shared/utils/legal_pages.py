"""Which ContentPage slug backs each legal route.

One map, so nothing can disagree about which text belongs to which address: the legal routes render the page at their
slug, `/info/<slug>` redirects to them, and the sitemap lists the legal route instead of `/info/<slug>`.
"""

from typing import Final

LEGAL_ROUTE_SLUGS: Final = {
    "terms-of-use": "terms",
    "privacy-policy": "privacy",
    "cookies-policy": "cookies",
    "return-policy": "return-policy",
}

# The path a legal page's slug is served at.
LEGAL_ROUTE_BY_SLUG: Final = {slug: f"/{route}" for route, slug in LEGAL_ROUTE_SLUGS.items()}
