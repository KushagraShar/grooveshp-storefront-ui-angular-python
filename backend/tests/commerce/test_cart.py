"""The visitor's cart, its lines, its quote and its stock."""

import httpx
import pytest

from app.schemas import django as schemas
from app.shared.i18n.checkout_reminder_consent import checkout_reminder_consent_text
from tests.commerce.samples import OTHER_UUID, UUID, Json, sample
from tests.commerce.shop import Shop, cart_cookie, set_cookies

EVENT_ID = "b7c1f0a2d94e4f6b8a1c3e5d7f9a0b12"


def make_cart(uuid: str = UUID, *, user: int | None = None, lines: int = 1) -> Json:
    return sample(schemas.RetrieveCartResponse, uuid=uuid, user=user, items=[make_item() for _ in range(lines)])


def make_item() -> Json:
    return sample(schemas.CartItem)


# --- reading ---


async def test_asks_nothing_of_django_for_a_visitor_with_neither_a_cart_nor_an_account(shop: Shop) -> None:
    response = await shop.get("/api/cart")

    assert response.status_code == 204
    assert response.content == b""
    assert set_cookies(response) == []
    assert shop.django.requests == []
    assert shop.event["cart"]["outcome"] == "no-identity"
    assert shop.event["level"] == "info"


async def test_fetches_a_guests_cart_by_the_uuid_their_cookie_carries(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(make_cart())

    response = await shop.get("/api/cart", headers={"x-forwarded-host": "evil.example"})

    assert response.status_code == 200
    assert response.json()["uuid"] == UUID
    assert shop.django.last.path == "/cart"
    assert shop.django.last.headers["x-cart-id"] == UUID
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"
    assert "authorization" not in shop.django.last.headers


async def test_fetches_a_shoppers_cart_with_their_token_and_reports_it(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply(make_cart(user=7))

    await shop.get("/api/cart")

    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
    assert "x-cart-id" not in shop.django.last.headers
    assert shop.event["cart"] == {
        "id": UUID,
        "signedIn": True,
        "accessToken": True,
        "cartId": False,
        "outcome": "loaded",
        "owner": "user",
        "lines": 1,
    }
    assert shop.event["level"] == "info"


async def test_keeps_the_cart_django_answers_with(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(make_cart(OTHER_UUID))

    assert cart_cookie(await shop.get("/api/cart")) == OTHER_UUID


async def test_warns_when_a_signed_in_shopper_is_handed_a_guests_cart(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply(make_cart(user=None))

    await shop.get("/api/cart")

    assert shop.event["cart"]["owner"] == "guest"
    assert shop.event["level"] == "warn"


async def test_answers_with_djangos_refusal_and_never_no_cart(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply({"detail": "Invalid token."}, 401)

    response = await shop.get("/api/cart")

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid token."}
    assert shop.event["cart"]["outcome"] == "auth-rejected"
    assert shop.event["level"] == "warn"


async def test_reports_a_session_that_lost_its_token(shop: Shop) -> None:
    shop.sign_in(access_token=None)
    shop.keep_cart(UUID)

    assert (await shop.get("/api/cart")).status_code == 401
    assert shop.event["cart"] == {
        "id": UUID,
        "signedIn": True,
        "accessToken": False,
        "cartId": True,
        "outcome": "no-identity",
    }
    assert shop.event["level"] == "warn"


async def test_answers_422_when_the_cart_drifts_from_the_contract(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply({**make_cart(), "items": "none"})

    assert (await shop.get("/api/cart")).status_code == 422
    assert shop.logged("validation:response")


# --- emptying ---


async def test_deletes_the_cart_and_then_forgets_it(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(None)

    response = await shop.delete("/api/cart")

    assert response.status_code == 204
    assert (shop.django.last.method, shop.django.last.path) == ("DELETE", "/cart")
    assert shop.django.last.headers["x-cart-id"] == UUID
    assert cart_cookie(response) == ""


async def test_keeps_the_cart_django_would_not_delete(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply({"detail": "Not found."}, 404)

    response = await shop.delete("/api/cart")

    assert response.status_code == 404
    assert cart_cookie(response) is None


async def test_empties_nothing_for_a_visitor_with_no_cart(shop: Shop) -> None:
    assert (await shop.delete("/api/cart")).status_code == 204
    assert shop.django.requests == []


async def test_forgets_the_cart_for_anyone_who_asks(shop: Shop) -> None:
    response = await shop.post("/api/cart/clear-session")

    assert response.json() == {"success": True}
    assert cart_cookie(response) == ""


# --- lines ---


def answer_of_a_change() -> Json:
    """What Django answers an add or a change with: the line, and the cart it sits in."""
    return {**make_item(), "cartId": UUID, "cart": make_cart()}


@pytest.mark.parametrize(
    ("method", "url", "body", "path"),
    [
        ("POST", "/api/cart/items", {"product": 4, "quantity": 2}, "/cart/item"),
        ("PUT", "/api/cart/items/7", {"quantity": 5}, "/cart/item/7"),
    ],
)
async def test_a_change_answers_with_the_cart_and_not_the_line(
    shop: Shop, method: str, url: str, body: Json, path: str
) -> None:
    changed = answer_of_a_change()
    shop.django.reply(changed)

    response = await shop.ask(method, url, body=body)

    assert response.json() == changed["cart"]
    assert (shop.django.last.method, shop.django.last.path) == (method, path)
    assert shop.django.last.body == body

    del changed["cart"]
    assert (await shop.ask(method, url, body=body)).status_code == 422


async def test_an_add_keeps_the_cart_it_made(shop: Shop) -> None:
    shop.django.reply(answer_of_a_change())

    response = await shop.post("/api/cart/items", {"product": 4, "quantity": 2})

    assert cart_cookie(response) == UUID
    assert shop.event["cart"] == {"item": {"productId": 4, "quantity": 2}}


async def test_forwards_the_attribution_and_refuses_a_click_id_django_does_not_know(shop: Shop) -> None:
    shop.django.reply(answer_of_a_change())
    line = {"product": 4, "quantity": 2, "attribution": {"utmSource": "newsletter", "clickIds": ["gclid"]}}

    await shop.post("/api/cart/items", line)
    assert shop.django.last.body == line

    refused = await shop.post("/api/cart/items", {"product": 4, "attribution": {"clickIds": ["no-click-id"]}})
    assert refused.status_code == 400
    assert len(shop.django.requests) == 1


@pytest.mark.parametrize(
    ("method", "url", "body"),
    [("POST", "/api/cart/items", {"product": 4, "quantity": 2}), ("PUT", "/api/cart/items/7", {"quantity": 5})],
)
@pytest.mark.parametrize(("enabled", "sent"), [("n~ad_storage", ["granted", EVENT_ID]), ("n", [None, None])])
async def test_metas_add_to_cart_rides_the_change_only_with_consent(
    shop: Shop, method: str, url: str, body: Json, enabled: str, sent: list[str | None]
) -> None:
    shop.configure(metaPixelId="123")
    shop.answer_the_banner(enabled)
    shop.django.reply(answer_of_a_change())

    response = await shop.ask(method, url, body=body, headers={"x-meta-event-id": EVENT_ID})

    assert response.status_code == 200
    headers = shop.django.last.headers
    assert [headers.get("x-consent-ads"), headers.get("x-meta-event-id")] == sent
    # The secret is on every call to Django; without consent it reports nothing.
    assert headers["x-internal-token"] == "shared-secret"


async def test_removes_a_line(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(None)

    response = await shop.delete("/api/cart/items/7")

    assert response.json() == {"success": True}
    assert (shop.django.last.method, shop.django.last.path) == ("DELETE", "/cart/item/7")


# --- quote ---


async def test_quotes_the_sessions_cart_with_the_choices_sent(shop: Shop) -> None:
    shop.sign_in()
    shop.keep_cart(UUID)
    quote = sample(schemas.QuoteCartResponse, expectedTotal={"amount": 6300, "currency": "EUR"})
    shop.django.reply(quote)
    choices = {"payWayId": 1, "shippingKind": "home_delivery", "countryId": "GR", "email": "a@b.gr"}

    response = await shop.post("/api/cart/quote", choices, headers={"x-cart-token": "agent-token"})

    assert response.json()["expectedTotal"] == {"amount": 6300, "currency": "EUR"}
    assert shop.django.last.body == choices
    assert shop.django.last.headers["x-cart-id"] == UUID
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
    assert "x-cart-token" not in shop.django.last.headers

    # Every choice is optional, the body itself too.
    assert (await shop.post("/api/cart/quote")).status_code == 200
    # An amount in cents that is not whole would be sent back as a total no order can match.
    shop.django.reply({**quote, "expectedTotal": {"amount": 63.5, "currency": "EUR"}})
    assert (await shop.post("/api/cart/quote", choices)).status_code == 422


async def test_refuses_a_choice_django_would_not_price(shop: Shop) -> None:
    assert (await shop.post("/api/cart/quote", {"shippingKind": "teleport"})).status_code == 400
    assert shop.django.requests == []


async def test_returns_djangos_refusal_to_quote(shop: Shop) -> None:
    refusal = {"detail": "Δεν γίνεται αποστολή.", "reason": "shipping_unavailable", "code": "shipping_unavailable"}
    shop.django.reply(refusal, 400)

    response = await shop.post("/api/cart/quote", {})

    assert (response.status_code, response.json()) == (400, refusal)


# --- stock ---


async def test_holds_the_carts_stock(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply({"reservationIds": [4, 5], "message": "Reserved"})

    response = await shop.post("/api/cart/reserve-stock")

    assert response.json() == {"reservationIds": [4, 5], "message": "Reserved"}
    assert shop.django.last.path == "/cart/reserve-stock"
    assert shop.event["cart"] == {"reservation": True}


@pytest.mark.parametrize("name", ["failed_items", "failedItems"])
async def test_names_the_lines_that_could_not_be_held(shop: Shop, name: str) -> None:
    shop.django.reply({"detail": "Not enough stock", name: [{"product_id": 1}]}, 409)

    response = await shop.post("/api/cart/reserve-stock")

    assert response.status_code == 409
    assert response.json() == {
        "code": "insufficient_stock",
        "detail": "Not enough stock",
        "failedItems": [{"product_id": 1}],
    }
    assert shop.logged("checkout:reserveStock:insufficientStock")


async def test_passes_on_any_other_refusal_to_hold_stock(shop: Shop) -> None:
    shop.django.reply({"detail": "Cart is empty."}, 400)

    response = await shop.post("/api/cart/reserve-stock")

    assert (response.status_code, response.json()) == (400, {"detail": "Cart is empty."})


@pytest.mark.parametrize("ids", [[0], [1.5], ["1"], list(range(1, 102))])
async def test_refuses_reservations_that_are_none(shop: Shop, ids: list[object]) -> None:
    assert (await shop.post("/api/cart/release-reservations", {"reservationIds": ids})).status_code == 400
    assert shop.django.requests == []


# --- the reminder ---


@pytest.mark.parametrize("locale", ["el", "en"])
async def test_a_reminder_is_kept_with_the_boxs_own_sentence(shop: Shop, locale: str) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(None)
    ticked = {"email": "maria@example.com", "consent": True}

    response = await shop.post(
        "/api/cart/checkout-reminder", {**ticked, "consentText": "anything"}, headers={"x-language": locale}
    )

    assert response.status_code == 204
    assert shop.django.last.path == "/cart/checkout-reminder"
    assert shop.django.last.headers["x-cart-id"] == UUID
    assert shop.django.last.headers["x-language"] == locale
    assert shop.django.last.body == {**ticked, "consentText": checkout_reminder_consent_text(locale)}


async def test_a_reminder_needs_an_address(shop: Shop) -> None:
    assert (await shop.post("/api/cart/checkout-reminder", {"email": "maria", "consent": True})).status_code == 400
    assert shop.django.requests == []


async def test_a_reminder_is_taken_back(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(None)

    assert (await shop.delete("/api/cart/checkout-reminder")).status_code == 204
    assert (shop.django.last.method, shop.django.last.path) == ("DELETE", "/cart/checkout-reminder")


# --- the assistant ---


async def test_adopts_the_assistants_cart(shop: Shop) -> None:
    shop.keep_cart(OTHER_UUID)
    shop.django.reply({"cart": make_cart(UUID), "merged": False})

    response = await shop.post("/api/cart/claim", {"uuid": UUID})

    assert response.json()["uuid"] == UUID
    assert shop.django.last.path == "/cart/claim"
    assert shop.django.last.body == {"uuid": UUID}
    assert shop.django.last.headers["x-cart-id"] == OTHER_UUID
    assert cart_cookie(response) == UUID


async def test_keeps_the_cart_when_the_claimed_one_is_unknown(shop: Shop) -> None:
    shop.keep_cart(OTHER_UUID)
    shop.django.reply({"detail": "Not found.", "code": "cart_not_found"}, 404)

    response = await shop.post("/api/cart/claim", {"uuid": UUID})

    assert response.status_code == 404
    assert cart_cookie(response) is None
    assert (await shop.post("/api/cart/claim", {"uuid": "not-a-uuid"})).status_code == 400
    assert len(shop.django.requests) == 1


async def test_trades_the_session_for_a_token_that_reaches_only_the_cart(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply({"token": "cart-token-1", "expiresIn": 1800, "cartId": "c", "user": 7})

    response = await shop.post("/api/cart/agent-token")

    assert response.json() == {"token": "cart-token-1", "expiresIn": 1800}
    assert shop.django.last.path == "/cart/agent-token"
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"


async def test_gives_a_visitor_no_cart_token(shop: Shop) -> None:
    assert (await shop.post("/api/cart/agent-token")).status_code == 401
    assert shop.django.requests == []


async def test_a_fault_of_djangos_never_reaches_the_browser(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply(httpx.Response(500, json={"detail": "a stack trace"}))

    response = await shop.get("/api/cart")

    assert response.status_code == 500
    assert "a stack trace" not in response.text
