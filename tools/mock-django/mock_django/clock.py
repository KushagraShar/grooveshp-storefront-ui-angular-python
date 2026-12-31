"""The mock's clock and ids. Both are fixed, so two runs answer the same bytes.

For a store that strangers visit (`deploy/vercel`), `go_live` starts the clock and makes ids and tokens impossible to
guess.
"""

import hashlib
import hmac
import secrets
from collections.abc import Iterable
from datetime import datetime, timedelta, timezone
from enum import IntEnum
from uuid import UUID

ATHENS = timezone(timedelta(hours=2))
NOW = datetime(2026, 12, 15, 10, 0, tzinfo=ATHENS)

# For what has to be valid whenever the mock runs (sessions, offers, gift cards): the storefront compares it with the
# real clock.
FAR_FUTURE = "2099-12-31T23:59:59+02:00"


class Scope(IntEnum):
    """What an id belongs to, so that a product and a cart with the same number never share a uuid."""

    PRODUCT = 1
    CART = 2
    CART_ITEM = 3
    PAY_WAY = 4
    LOCKER = 5
    ORDER = 6
    ORDER_ITEM = 7
    SEARCH = 8
    CATEGORY = 9
    ATTRIBUTE = 10
    ATTRIBUTE_VALUE = 11
    PRODUCT_IMAGE = 12
    REVIEW = 13
    ALERT = 14
    FAVOURITE = 15
    COUNTRY = 16
    REGION = 17
    BLOG_POST = 18
    BLOG_CATEGORY = 19
    BLOG_TAG = 20
    BLOG_AUTHOR = 21
    BLOG_COMMENT = 22
    CONTENT_PAGE = 23
    USER = 24
    ADDRESS = 25
    BUSINESS = 26
    GIFT_CARD = 27
    STATION = 28
    SHIPMENT = 29
    NOTIFICATION = 30
    TOPIC = 31
    MESSAGE = 32
    PURCHASE = 33
    IMPRESSION = 34


# Set by `go_live`: whoever knows an order's uuid may read the order.
_secret = b""
_GAP = 100


def go_live(secret: bytes = b"") -> None:
    """Several copies of the store have to agree on the secret; one alone may choose its own."""
    global _secret
    _secret = secret or secrets.token_bytes(32)


def next_number(taken: Iterable[int]) -> int:
    """The number of a new record. Live a few are left out: another copy of the store may be taking the next one."""
    return max(taken, default=0) + 1 + (secrets.randbelow(_GAP) if _secret else 0)


def token(kind: str, number: int) -> str:
    """What names a session or signs a call."""
    return f"{kind}-{secrets.token_urlsafe(32)}" if _secret else f"{kind}-{number:06d}"


def uid(scope: Scope, number: int) -> str:
    """A valid v4 uuid that says what it names and is the same on every run."""
    if _secret:
        digest = hmac.digest(_secret, f"{scope}:{number}".encode(), hashlib.sha256)
        return str(UUID(bytes=digest[:16], version=4))
    return f"00000000-0000-4{scope:03x}-8000-{number:012x}"


def _now() -> datetime:
    return datetime.now(ATHENS) if _secret else NOW


def now() -> str:
    return _now().isoformat()


def timestamp() -> float:
    return _now().timestamp()


def days_ago(days: float) -> str:
    return (_now() - timedelta(days=days)).isoformat()


def date_in(days: int) -> str:
    return (_now() + timedelta(days=days)).date().isoformat()
