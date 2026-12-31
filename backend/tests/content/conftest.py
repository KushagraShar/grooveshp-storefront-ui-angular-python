"""The store of the shop's tests, with a staff member of its page builder."""

from datetime import UTC, datetime, timedelta

import pytest

from app.core.sealed_cookie import seal
from app.shared.constants.builder_session import BUILDER_SESSION_COOKIE
from tests.commerce.conftest import django, lines, settings, shop
from tests.commerce.samples import Json
from tests.commerce.shop import Shop

__all__ = ["django", "lines", "settings", "shop"]

STAFF_TOKEN = "knox-secret-token"
STAFF = {"id": 7, "name": "Maria Papadopoulou", "role": "admin"}


def staff_session(**changes: str) -> Json:
    expires_at = (datetime.now(UTC) + timedelta(hours=1)).isoformat()
    return {"token": STAFF_TOKEN, "expiresAt": expires_at, "staff": STAFF, **changes}


@pytest.fixture
def staff(shop: Shop) -> Shop:
    """The visitor signed in to the page builder."""
    shop.keep(BUILDER_SESSION_COOKIE, seal(staff_session(), "builder-session"))
    return shop
