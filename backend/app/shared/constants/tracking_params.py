"""The query params an ad or a campaign appends to a landing URL: where a visitor came from, never what a page shows.

A param here is left out of the page cache's key and never reaches a cached render, so every URL that differs only in it
is ONE entry. The browser's address bar keeps it, which is where the consent-gated pixels read it. Add one only if no
page, filter or redirect reads it.
"""

from typing import Final, get_args

from app.schemas.django import ClickIdsEnum
from app.shared.constants.referral import REFERRAL_PARAM

# The click ids whose presence an order records: exactly Django's own list.
CLICK_ID_PARAMS: Final[tuple[str, ...]] = get_args(ClickIdsEnum)

# Google Ads' marker beside `gclid`, and who sent the visitor: a store that pays referrals takes `ref` off the address
# before this (`app/middleware/referral.py`), elsewhere no page reads it.
_OTHER_TRACKING_PARAMS: Final = ("gad_source", REFERRAL_PARAM)

UTM_PARAM_PREFIX: Final = "utm_"
TRACKING_PARAMS: Final = frozenset((*CLICK_ID_PARAMS, *_OTHER_TRACKING_PARAMS))
