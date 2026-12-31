"""The query of the suggestions that have no product page behind them."""

from typing import Annotated, Final, Literal

from pydantic import StringConstraints

from app.schemas.base import MISSING, Opt, WireModel

# Positive product ids, written plainly: no empty element, no leading zero.
SEEDS_PATTERN: Final = r"^[1-9][0-9]*(,[1-9][0-9]*)*$"


class StoreRecommendationsQuery(WireModel):
    """Django's query without `seed` and `exclude`, which belong to a product's page."""

    surface: Literal["pdp", "cart", "out_of_stock", "empty_cart", "order_email"] = "pdp"
    limit: Opt[Annotated[str, StringConstraints(pattern=r"^-?[0-9]+$")]] = MISSING
    seeds: Opt[Annotated[str, StringConstraints(pattern=SEEDS_PATTERN)]] = MISSING
