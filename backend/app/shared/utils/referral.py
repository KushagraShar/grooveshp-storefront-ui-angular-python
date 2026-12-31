"""What a store pays for an invitation."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class ReferralTerms:
    """Points for each side, the friend's always above 0, and how many friends one shopper is paid for."""

    referrer_points: float
    friend_points: float
    max_friends: int


def referral_terms(values: Mapping[str, Any] | None, loyalty_on: bool) -> ReferralTerms | None:
    """The store's terms by Django's own rule, or `None` while referral rewards are off.

    The friend's points decide: the code of a link is kept before the visitor chose any cookies, which is allowed for a
    reward the visitor asked for, not for one only the referrer would get.
    """
    if not loyalty_on or not values:
        return None
    referrer = values["loyaltyReferralReferrerPoints"]
    friend_points = values["loyaltyReferralFriendPoints"]
    if referrer < 0 or friend_points <= 0:
        return None
    max_friends = values["loyaltyReferralMaxFriends"]
    return ReferralTerms(referrer if max_friends > 0 else 0, friend_points, max_friends)
