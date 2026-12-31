"""The two links that put a cart in the visitor's browser: the assistant's and the reminder email's."""

from typing import Any

import pytest

from app.schemas import django as schemas
from app.shared.constants.cart_notice import CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_MAX_AGE, CART_NOTICE_LEFT_OUT
from tests.commerce.samples import OTHER_UUID, UUID, Json, sample
from tests.commerce.shop import Shop, cart_cookie, set_cookies

MERGED = "22222222-2222-4222-8222-222222222222"


def claimed(uuid: str = UUID, *, merged: bool = False, **cart: Any) -> Json:
    return {"cart": sample(schemas.RetrieveCartResponse, uuid=uuid, **cart), "merged": merged}


def notices(cookies: list[str]) -> list[str]:
    return [cookie for cookie in cookies if cookie.startswith(f"{CART_NOTICE_COOKIE}=")]


async def test_claims_the_links_cart_for_the_shoppers_own_session(shop: Shop) -> None:
    shop.keep_cart(OTHER_UUID)
    shop.django.reply(claimed())

    response = await shop.get(f"/cart/claim?uuid={UUID}", headers={"x-forwarded-host": "evil.example"})

    assert (response.status_code, response.headers["location"]) == (302, "/cart")
    assert (shop.django.last.method, shop.django.last.path) == ("POST", "/cart/claim")
    assert shop.django.last.body == {"uuid": UUID}
    # The shopper's own cart, so Django can keep what is in it.
    assert shop.django.last.headers["x-cart-id"] == OTHER_UUID
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"
    assert cart_cookie(response) == UUID
    assert shop.event["cart"] == {"claimed": UUID, "merged": False}


async def test_tells_the_cart_page_only_that_something_was_left_out(shop: Shop) -> None:
    shop.django.reply(claimed(MERGED, merged=True, mergeWarning="Κάποια προϊόντα έμειναν εκτός."))

    [notice] = notices(set_cookies(await shop.get(f"/cart/claim?uuid={UUID}")))

    # The page reads it, so it is not HttpOnly.
    assert sorted(notice.split("; ")) == [
        f"Max-Age={CART_NOTICE_COOKIE_MAX_AGE}",
        "Path=/",
        "SameSite=Lax",
        "Secure",
        f"{CART_NOTICE_COOKIE}={CART_NOTICE_LEFT_OUT}",
    ]

    shop.django.reply(claimed(MERGED, merged=True))
    assert notices(set_cookies(await shop.get(f"/cart/claim?uuid={UUID}"))) == []


async def test_keeps_the_cart_django_answers_with(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply(claimed(MERGED, merged=True, user=7))

    assert cart_cookie(await shop.get(f"/cart/claim?uuid={UUID}")) == MERGED
    assert shop.event["cart"] == {"claimed": MERGED, "merged": True}


async def test_does_nothing_on_a_store_without_the_cart(shop: Shop) -> None:
    shop.switch_off("cart")
    shop.keep_cart(OTHER_UUID)

    response = await shop.get(f"/cart/claim?uuid={UUID}")

    assert (response.status_code, response.headers["location"]) == (302, "/cart")
    assert set_cookies(response) == []
    assert shop.django.requests == []


@pytest.mark.parametrize(
    ("query", "location"), [("?uuid=not-a-uuid", "/cart"), ("", "/cart"), ("?locale=en&uuid=not-a-uuid", "/en/cart")]
)
async def test_a_link_without_a_cart_only_leads_to_the_page(shop: Shop, query: str, location: str) -> None:
    response = await shop.get(f"/cart/claim{query}")

    assert (response.status_code, response.headers["location"]) == (302, location)
    assert set_cookies(response) == []
    assert shop.django.requests == []


@pytest.mark.parametrize(
    ("locale", "location"), [("en", "/en/cart"), ("el", "/cart"), ("de", "/cart"), ("..%2Fadmin", "/cart")]
)
async def test_leads_to_the_page_in_the_language_the_link_names(shop: Shop, locale: str, location: str) -> None:
    shop.django.reply(claimed())

    response = await shop.get(f"/cart/claim?locale={locale}&uuid={UUID}")

    assert response.headers["location"] == location
    assert cart_cookie(response) == UUID


@pytest.mark.parametrize(
    ("reply", "status"),
    [({"detail": "Not found.", "code": "cart_not_found"}, 404), (sample(schemas.RetrieveCartResponse, uuid=UUID), 200)],
    ids=["an unknown cart", "an answer that is no claim"],
)
async def test_keeps_the_visitors_cart_when_the_claim_fails(shop: Shop, reply: Json, status: int) -> None:
    shop.keep_cart(OTHER_UUID)
    shop.django.reply(reply, status)

    for url in (f"/cart/claim?uuid={UUID}", f"/cart/restore/{UUID}"):
        response = await shop.get(url)
        assert (response.status_code, response.headers["location"]) == (302, "/cart")
        assert cart_cookie(response) is None


@pytest.mark.parametrize(
    ("kept", "merged", "location"),
    [
        (UUID, False, "/cart?recovered=1"),
        (OTHER_UUID, True, "/cart?recovered=merged"),
        (OTHER_UUID, False, "/cart?recovered=1"),
    ],
)
async def test_takes_the_reminded_cart_back(shop: Shop, kept: str, merged: bool, location: str) -> None:
    shop.keep_cart(OTHER_UUID)
    shop.django.reply(claimed(kept, merged=merged))

    response = await shop.get(f"/cart/restore/{UUID}")

    assert (response.status_code, response.headers["location"]) == (302, location)
    assert shop.django.last.body == {"uuid": UUID}
    assert shop.django.last.headers["x-cart-id"] == OTHER_UUID
    assert cart_cookie(response) == kept


async def test_a_reminder_keeps_its_language(shop: Shop) -> None:
    shop.django.reply(claimed())

    response = await shop.get(f"/en/cart/restore/{UUID}")

    assert response.headers["location"] == "/en/cart?recovered=1"
    assert cart_cookie(response) == UUID
