"""The answer of `GET /api/user/account/summary`: the signed-in shopper's figures the account band shows."""

from typing import Any, TypedDict


class LoyaltyFigures(TypedDict):
    pointsBalance: int
    tier: dict[str, Any] | None


class AccountSummary(TypedDict):
    """A part is `None` when there is nothing to show for it.

    The store has the feature switched off or, for `businessStatus`, the shopper has no business profile.
    """

    ordersCount: int
    """Orders the shopper has placed, all statuses."""

    loyalty: LoyaltyFigures | None

    giftCardBalance: float | None
    """Balance left on the shopper's active, unexpired gift cards."""

    businessStatus: str | None
