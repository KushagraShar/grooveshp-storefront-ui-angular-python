"""Leaving for Viva's payment page and coming back to one address, in the language the shopper left in."""

import httpx
import pytest

from app.schemas import django as schemas
from tests.commerce.samples import OTHER_UUID, UUID, Json, sample
from tests.commerce.shop import Reply, Shop, set_cookies

TRANSACTION = "b1a2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d"
ORDER_CODE = "1234567890123456"
RETURN = f"/checkout/viva-return?t={TRANSACTION}&s={ORDER_CODE}"
LOOKUP_FAILED = "/cart?paymentError=lookup"
STILL_CHECKING = f"/checkout/checking?s={ORDER_CODE}&t={TRANSACTION}"
ORDER = {"kind": "order", "id": 7, "uuid": UUID, "status": "PENDING", "paymentStatus": "COMPLETED"}
PURCHASE = {"kind": "gift_card_purchase", "purchaseUuid": OTHER_UUID, "purchaseStatus": "PENDING"}


def unreachable(_: object) -> None:
    raise httpx.ConnectError("no route to host")


async def test_asks_django_about_the_payment_as_the_callers_store(shop: Shop) -> None:
    shop.django.reply(ORDER)

    await shop.get(RETURN, headers={"x-forwarded-host": "evil.example"})

    assert shop.django.last.path == "/order/viva_return"
    assert shop.django.last.query == {"t": TRANSACTION, "s": ORDER_CODE}
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"


@pytest.mark.parametrize(
    ("query", "location"),
    [
        (f"?t={TRANSACTION}&s={ORDER_CODE}", f"/checkout/success/{UUID}?s={ORDER_CODE}&t={TRANSACTION}"),
        # The webhook has not landed.
        (f"?s={ORDER_CODE}", f"/checkout/success/{UUID}?s={ORDER_CODE}"),
        (f"?t={TRANSACTION}", f"/checkout/success/{UUID}?t={TRANSACTION}"),
    ],
)
async def test_an_order_goes_to_its_success_page(shop: Shop, query: str, location: str) -> None:
    shop.django.reply(ORDER)

    response = await shop.get(f"/checkout/viva-return{query}")

    assert (response.status_code, response.headers["location"]) == (302, location)


async def test_a_gift_card_goes_to_its_own_result_page(shop: Shop) -> None:
    shop.django.reply(PURCHASE)

    assert (await shop.get(RETURN)).headers["location"] == f"/gift-cards/success?purchase={OTHER_UUID}"


async def test_a_return_that_names_no_payment_goes_to_the_cart(shop: Shop) -> None:
    response = await shop.get("/checkout/viva-return")

    assert (response.status_code, response.headers["location"]) == (302, LOOKUP_FAILED)
    assert shop.django.requests == []


@pytest.mark.parametrize("status", [400, 404])
async def test_a_payment_django_does_not_know_goes_to_the_cart(shop: Shop, status: int) -> None:
    shop.django.reply({"detail": "Not found."}, status)

    assert (await shop.get(RETURN)).headers["location"] == LOOKUP_FAILED
    assert shop.logged("vivaReturn:resolveOrder")[0]["orderCode"] == ORDER_CODE


@pytest.mark.parametrize(
    "reply",
    [
        unreachable,
        httpx.Response(500, json={"detail": "x"}),
        httpx.Response(429, json={"detail": "x"}),
        # Neither branch of the contract may ever become /checkout/success/undefined.
        {"kind": "order", "id": 7},
        {"kind": "gift_card_purchase", "purchaseStatus": "PENDING"},
        {"kind": "order", "id": 7, "uuid": UUID, "status": "PENDING"},
        {"kind": "refund", "uuid": UUID},
        {name: value for name, value in ORDER.items() if name != "kind"},
        {**ORDER, "uuid": "not-a-uuid"},
    ],
)
async def test_any_other_failure_says_the_payment_is_still_being_checked(shop: Shop, reply: Reply) -> None:
    shop.django.reply(reply)

    response = await shop.get(RETURN)

    assert (response.status_code, response.headers["location"]) == (302, STILL_CHECKING)
    assert shop.logged("vivaReturn:resolveOrder")[0]["orderCode"] == ORDER_CODE


async def test_refuses_an_oversized_parameter(shop: Shop) -> None:
    assert (await shop.get(f"/checkout/viva-return?t={'x' * 65}")).status_code == 400
    assert shop.django.requests == []


# --- the language ---


@pytest.mark.parametrize(
    ("reply", "location"),
    [
        (ORDER, f"/en/checkout/success/{UUID}?s={ORDER_CODE}"),
        (PURCHASE, f"/en/gift-cards/success?purchase={OTHER_UUID}"),
        (httpx.Response(404, json={"detail": "x"}), "/en/cart?paymentError=lookup"),
        (httpx.Response(503, json={"detail": "x"}), f"/en/checkout/checking?s={ORDER_CODE}"),
    ],
)
async def test_comes_back_in_the_language_it_left_in(shop: Shop, reply: Reply, location: str) -> None:
    shop.keep("payment_language", "en")
    shop.django.reply(reply)

    assert (await shop.get(f"/checkout/viva-return?s={ORDER_CODE}")).headers["location"] == location


@pytest.mark.parametrize("language", ["el", "xx", "%2F%2Fevil.example"])
async def test_any_other_language_is_the_unprefixed_page(shop: Shop, language: str) -> None:
    shop.keep("payment_language", language)

    assert (await shop.get("/checkout/viva-return")).headers["location"] == LOOKUP_FAILED


URLS = {"successUrl": "https://shop.test/en/checkout/success/x", "cancelUrl": "https://shop.test/en/checkout"}
PURCHASE_REQUEST = {
    "amount": 50,
    "buyerEmail": "a@b.gr",
    "recipientEmail": "c@d.gr",
    "legalDocuments": [
        {"slug": "terms", "contentHash": "a" * 64},
        {"slug": "privacy", "contentHash": "b" * 64},
    ],
}


@pytest.mark.parametrize(
    ("url", "body", "answer"),
    [
        (
            f"/api/orders/5/create-checkout-session?uuid={UUID}",
            URLS,
            sample(schemas.CreateOrderCheckoutSessionResponse),
        ),
        ("/api/giftcard/purchase", PURCHASE_REQUEST, sample(schemas.PurchaseGiftCardResponse)),
    ],
    ids=["an order", "a gift card"],
)
async def test_keeps_the_language_only_for_vivas_page(shop: Shop, url: str, body: Json, answer: Json) -> None:
    english = {"x-language": "en"}

    shop.django.reply({**answer, "provider": "viva_wallet"})
    response = await shop.post(url, body, headers=english)
    assert response.status_code == 200
    assert set_cookies(response) == [
        "payment_language=en; Max-Age=86400; Path=/checkout/viva-return; HttpOnly; Secure; SameSite=Lax"
    ]

    # Stripe returns to the page's own address.
    shop.django.reply({**answer, "provider": "stripe"})
    assert set_cookies(await shop.post(url, body, headers=english)) == []

    shop.django.reply({"detail": "x"}, 400)
    response = await shop.post(url, body, headers=english)
    assert response.status_code == 400
    assert set_cookies(response) == []
