"""Gift cards: what one still holds, the shopper's own, and withdrawing from a purchase."""

import pytest

from app.schemas import django as schemas
from tests.commerce.samples import UUID, Json, sample
from tests.commerce.shop import Shop

CARD = {"code": "GC-TEST-0001", "balance": 30, "currency": "EUR", "expiresAt": None, "isRedeemable": True}
CODE = {"code": "GC-TEST-0001"}


async def test_names_the_cart_only_when_the_checkout_asks(shop: Shop) -> None:
    """What the cart's own unpaid order holds of the card counts as available for that cart alone."""
    shop.keep_cart(UUID)
    shop.django.reply(CARD)

    response = await shop.post("/api/giftcard/check", {**CODE, "forCart": True})
    assert response.json() == CARD
    assert (shop.django.last.path, shop.django.last.body) == ("/giftcard/check", CODE)
    assert shop.django.last.headers["x-cart-id"] == UUID

    await shop.post("/api/giftcard/check", CODE)
    assert shop.django.last.body == CODE
    assert "x-cart-id" not in shop.django.last.headers


async def test_names_a_shoppers_cart_by_their_token(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply(CARD)

    await shop.post("/api/giftcard/check", {**CODE, "forCart": True})
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"

    await shop.post("/api/giftcard/check", CODE)
    assert "authorization" not in shop.django.last.headers


async def test_returns_djangos_refusal_of_a_code(shop: Shop) -> None:
    refusal = {"detail": "Άγνωστη δωροκάρτα.", "code": "gift_card_unknown"}
    shop.django.reply(refusal, 400)

    response = await shop.post("/api/giftcard/check", CODE)

    assert (response.status_code, response.json()) == (400, refusal)


async def test_lists_a_card_without_a_recipient(shop: Shop) -> None:
    assert (await shop.get("/api/giftcard/mine")).status_code == 401

    shop.sign_in()
    card = sample(schemas.GiftCard, recipientEmail=None, recipientName="")
    shop.django.reply({"count": 1, "results": [card]})
    response = await shop.get("/api/giftcard/mine")

    assert response.json()["results"] == [card]
    assert shop.django.last.path == "/giftcard/mine"


# --- withdrawing ---

STATEMENT: Json = {"purchaseId": 12, "email": "maria@example.com", "key": UUID, "fullName": "Μαρία Παπαδοπούλου"}
OWNED = {name: value for name, value in STATEMENT.items() if name != "email"}


async def test_takes_a_guests_statement_on_a_store_that_sells_no_cards_any_more(shop: Shop) -> None:
    """The right to withdraw outlives the selling of gift cards."""
    shop.switch_off("giftCards")
    shop.sign_in()
    recorded = sample(schemas.CreateGiftCardWithdrawalResponse)
    shop.django.reply(recorded, 201)

    response = await shop.post("/api/giftcard/withdrawal", STATEMENT)

    assert (response.status_code, response.json()) == (200, recorded)
    assert (shop.django.last.path, shop.django.last.body) == ("/giftcard/withdrawal", {**STATEMENT, "reason": ""})
    assert "authorization" not in shop.django.last.headers


async def test_takes_the_buyers_statement_with_their_token(shop: Shop) -> None:
    assert (await shop.post("/api/giftcard/withdrawal", OWNED)).status_code == 401
    assert shop.django.requests == []

    shop.sign_in()
    shop.django.reply(sample(schemas.CreateGiftCardWithdrawalResponse), 201)
    await shop.post("/api/giftcard/withdrawal", {**OWNED, "reason": "Άλλαξα γνώμη"})

    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
    assert shop.django.last.body == {**OWNED, "reason": "Άλλαξα γνώμη"}


async def test_opens_a_purchase_by_its_number_and_email(shop: Shop) -> None:
    shop.sign_in()
    eligibility = sample(schemas.LookupGiftCardWithdrawalResponse)
    shop.django.reply(eligibility)

    response = await shop.post("/api/giftcard/withdrawal/lookup", {"purchaseId": 12, "email": "maria@example.com"})

    assert response.json() == eligibility
    assert shop.django.last.path == "/giftcard/withdrawal/lookup"
    assert "authorization" not in shop.django.last.headers


async def test_opens_a_purchase_without_an_email_for_its_signed_in_buyer(shop: Shop) -> None:
    assert (await shop.post("/api/giftcard/withdrawal/lookup", {"purchaseId": 12})).status_code == 401
    assert shop.django.requests == []

    shop.sign_in()
    shop.django.reply(sample(schemas.LookupGiftCardWithdrawalResponse))
    assert (await shop.post("/api/giftcard/withdrawal/lookup", {"purchaseId": 12})).status_code == 200
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"


@pytest.mark.parametrize("body", [{"purchaseId": 12, "email": "maria"}, {"email": "a@b.gr"}])
async def test_refuses_a_lookup_that_names_no_purchase(shop: Shop, body: Json) -> None:
    assert (await shop.post("/api/giftcard/withdrawal/lookup", body)).status_code == 400
    assert shop.django.requests == []
