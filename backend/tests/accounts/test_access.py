"""Who may ask each route: what a guest, a store without the feature and the route table itself are told."""

import importlib
import pkgutil

import pytest
from fastapi import APIRouter
from fastapi.routing import APIRoute

from app.api import _allauth
from app.core.all_auth_handler import all_auth_handler
from app.core.context import RequestContext
from tests.accounts.conftest import Browser, FakeDjango
from tests.accounts.fixtures import make_store

# The store feature each route belongs to, as Django gates the endpoint behind it.
GATED = [
    ("GET", "/api/b2b/prices", "wholesale"),
    ("GET", "/api/b2b/profile", "wholesale"),
    ("PUT", "/api/b2b/profile", "wholesale"),
    ("GET", "/api/loyalty/tiers", "loyalty"),
    ("GET", "/api/loyalty/product/1/points", "loyalty"),
    ("GET", "/api/loyalty/product/points", "loyalty"),
    ("GET", "/api/loyalty/referral", "loyalty"),
    ("PUT", "/api/loyalty/streak/badge", "loyalty"),
    ("POST", "/api/loyalty/streak/read", "loyalty"),
    ("GET", "/api/loyalty/summary", "loyalty"),
    ("GET", "/api/loyalty/transactions", "loyalty"),
    ("DELETE", "/api/notification/push/devices/1", "webPush"),
    ("POST", "/api/notification/push/devices", "webPush"),
    ("POST", "/api/notification/push/subscribe", "webPush"),
    ("GET", "/api/subscriptions/newsletter", "newsletter"),
    ("POST", "/api/subscriptions/newsletter", "newsletter"),
    ("POST", "/api/subscriptions/topics/1/subscribe", "newsletter"),
    ("GET", "/api/subscriptions/topics", "newsletter"),
    ("DELETE", "/api/subscriptions/user/1", "newsletter"),
    ("GET", "/api/subscriptions/user", "newsletter"),
    ("GET", "/api/user/account/1/favourite-products", "favourites"),
    ("GET", "/api/user/account/1/liked-blog-posts", "blog"),
    ("GET", "/api/user/account/1/product-reviews", "accountReviews"),
]

# A guest may ask these.
PUBLIC = {"/api/loyalty/tiers", "/api/loyalty/product/1/points", "/api/subscriptions/newsletter"}
SIGNED_IN = [
    *((method, path) for method, path, _ in GATED if path not in PUBLIC),
    ("POST", "/api/notification/push/unsubscribe"),
    ("GET", "/api/notification/user/1"),
    ("PATCH", "/api/notification/user/1"),
    ("DELETE", "/api/notification/user/1"),
    ("GET", "/api/notification/user/unseen-count"),
    ("POST", "/api/notification/user/mark-all-as-seen"),
    ("POST", "/api/notification/user/mark-all-as-unseen"),
    ("POST", "/api/notification/user/mark-as-seen"),
    ("POST", "/api/notification/user/mark-as-unseen"),
    ("GET", "/api/user/account/summary"),
    ("GET", "/api/user/account/1"),
    ("PUT", "/api/user/account/1"),
    ("PATCH", "/api/user/account/1"),
    ("GET", "/api/user/account/1/notifications"),
    ("POST", "/api/user/account/1/change-username"),
    ("POST", "/api/user/account/1/request-data-export"),
    ("GET", "/api/user/account/1/data-exports"),
    ("GET", "/api/user/account/1/data-exports/1/download"),
    ("POST", "/api/user/account/1/delete-account"),
    ("GET", "/api/user/addresses"),
    ("POST", "/api/user/addresses"),
    ("GET", "/api/user/addresses/1"),
    ("PUT", "/api/user/addresses/1"),
    ("DELETE", "/api/user/addresses/1"),
    ("POST", "/api/user/addresses/1/set-main"),
    ("GET", "/api/user/email-preferences"),
    ("PATCH", "/api/user/email-preferences"),
    ("GET", "/api/websocket/user/ticket"),
]


@pytest.mark.parametrize(("method", "path", "feature"), GATED)
async def test_answers_404_without_asking_django_while_the_store_has_the_feature_off(
    django: FakeDjango, browser: Browser, method: str, path: str, feature: str
) -> None:
    await browser.sign_in()
    django.store = make_store(feature)

    assert (await browser.ask(method, path)).status_code == 404
    assert django.requests == []


@pytest.mark.parametrize(("method", "path"), SIGNED_IN)
async def test_answers_401_to_a_guest_without_asking_django(
    django: FakeDjango, browser: Browser, method: str, path: str
) -> None:
    response = await browser.ask(method, path)

    assert response.status_code == 401
    assert django.requests == []


async def test_answers_401_to_a_session_that_lost_its_access_token(django: FakeDjango, browser: Browser) -> None:
    await browser.hold({"user": {"id": 5}})

    # A guest may ask this one, but Django would take the shopper for one.
    assert (await browser.get("/api/loyalty/product/1/points")).status_code == 401
    assert (await browser.get("/api/loyalty/summary")).status_code == 401
    assert django.requests == []


# --- the allauth routes ---


def all_auth_routes() -> list[APIRoute]:
    modules = [
        importlib.import_module(module.name)
        for module in pkgutil.walk_packages(_allauth.__path__, f"{_allauth.__name__}.")
    ]
    return [route for module in modules for route in getattr(module, "router", APIRouter()).routes]


def test_every_route_that_asks_allauth_goes_through_its_handler() -> None:
    """It is what keeps Django's tokens from the browser, whichever way a route answers."""

    @all_auth_handler()
    async def wrapped(_ctx: RequestContext) -> None: ...

    routes = all_auth_routes()
    unwrapped = [route.path for route in routes if route.endpoint.__code__ is not wrapped.__code__]

    assert len(routes) == 51
    assert unwrapped == []
