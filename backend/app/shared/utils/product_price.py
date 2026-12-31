"""What a product costs, and what may be said of a reduction."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class PriceAnnouncement:
    """A price reduction a shopper may be told about (EU Omnibus rule)."""

    # The lowest price of the 30 days before the reduction started.
    prior_price: float
    # Whole percent between the prior and the current price, as Django worked it out.
    percent: float


def product_current_price(product: Mapping[str, Any]) -> float:
    """What a consumer pays now: with the promotions that need nothing of the cart, so as the cart says.

    `effectivePrice` is null until the price has been recorded; the product is then sold at its `finalPrice`.
    """
    effective = product.get("effectivePrice")
    return product["finalPrice"] if effective is None else effective


def product_announcement(product: Mapping[str, Any]) -> PriceAnnouncement | None:
    """The reduction a product may announce: only with the prior price Django froze when the reduction started."""
    prior, percent = product.get("priorPrice"), product.get("announcedDiscountPercent")
    return None if prior is None or percent is None else PriceAnnouncement(prior, percent)
