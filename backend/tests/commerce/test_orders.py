"""Placing an order, and what is done with one afterwards."""

from typing import Any

import httpx
import pytest

from app.schemas import django as schemas
from tests.commerce.samples import OTHER_UUID, UUID, Json, sample
from tests.commerce.shop import Shop

# What the checkout sends for a guest's order with home delivery.
ORDER_REQUEST: Json = {
    "payWayId": 1,
    "firstName": "Maria",
    "lastName": "Papadopoulou",
    "email": "maria@example.com",
    "street": "Egnatias",
    "streetNumber": "12",
    "city": "Thessaloniki",
    "zipcode": "546 22",
    "countryId": "GR",
    "phone": "+306900000000",
    "termsAccepted": True,
    "expectedTotal": {"amount": 6300, "currency": "EUR"},
    "expectedCartDigest": "digest-of-the-cart",
    "legalDocuments": [
        {"slug": "terms", "contentHash": "a" * 64},
        {"slug": "privacy", "contentHash": "b" * 64},
    ],
}
# Of a request that names no other: the socket's peer.
PEER = {"client_ip_address": "10.1.2.3"}
PDF = b"%PDF-1.7 a specimen"


def make_order(**overrides: Any) -> Json:
    return sample(schemas.OrderDetail, **{"id": 7, "uuid": UUID, "isFirstOrder": True, **overrides})


def order_without(field: str) -> Json:
    return {name: value for name, value in ORDER_REQUEST.items() if name != field}


# --- placing it ---


async def test_places_the_order_of_the_sessions_cart_as_the_shopper(shop: Shop) -> None:
    shop.keep_cart(OTHER_UUID)
    shop.django.reply(make_order())

    response = await shop.post(
        "/api/orders",
        ORDER_REQUEST,
        headers={
            "user-agent": "Mozilla/5.0 (iPhone) Instagram 300.0",
            "cf-connecting-ip": "203.0.113.9",
            "x-origin-verify": "edge-secret",
            "x-forwarded-host": "evil.example",
        },
    )

    assert response.status_code == 200
    assert response.json()["uuid"] == UUID
    sent = shop.django.last
    assert (sent.method, sent.path) == ("POST", "/order")
    assert sent.headers["x-cart-id"] == OTHER_UUID
    assert sent.headers["x-forwarded-host"] == "shop.test"
    assert sent.headers["user-agent"] == "Mozilla/5.0 (iPhone) Instagram 300.0"
    assert sent.headers["x-real-ip"] == "203.0.113.9"
    assert sent.headers["x-origin-verify"] == "edge-secret"
    assert sent.body["legalDocuments"] == ORDER_REQUEST["legalDocuments"]
    assert shop.event["order"] == {"created": True}


async def test_forwards_what_the_buyer_chose(shop: Shop) -> None:
    shop.django.reply(make_order())
    choices = {
        "marketingOptOut": True,
        "ga4": {
            "clientId": "1234567890.1700000000",
            "sessionId": "1700000123",
            "adUserData": True,
            "adPersonalization": False,
        },
        "googleAds": {"gclid": "Cj0KCQjw_abc-123", "adUserData": True, "adPersonalization": True},
    }

    await shop.post("/api/orders", {**ORDER_REQUEST, **choices})

    assert {name: shop.django.last.body[name] for name in choices} == choices


async def test_adds_what_meta_matches_by_to_what_the_browser_sent(shop: Shop) -> None:
    shop.keep("_fbp", "fb.1.1700000000.123")
    shop.keep("_fbc", "fb.1.1700000000.IwAR%3Dclick")
    shop.django.reply(make_order())
    sent = {"event_ids": {"purchase": "evt-1"}, "consent": True}
    forged = {"client_ip_address": "6.6.6.6", "client_user_agent": "forged"}

    await shop.post(
        "/api/orders",
        {**ORDER_REQUEST, "meta": {**sent, **forged}},
        headers={"user-agent": "Mozilla/5.0 (Android)", "cf-connecting-ip": "198.51.100.4"},
    )

    assert shop.django.last.body["meta"] == {
        **sent,
        "fbp": "fb.1.1700000000.123",
        "fbc": "fb.1.1700000000.IwAR=click",
        "client_user_agent": "Mozilla/5.0 (Android)",
        "client_ip_address": "198.51.100.4",
    }


@pytest.mark.parametrize(
    ("cookie", "meta"),
    [
        # Any third-party script can set such a cookie, and the shopper must still be able to check out.
        ("tracker=%E0%A4%A; _fbp=fb.1.1700000000.123", {"fbp": "fb.1.1700000000.123"}),
        (" _fbc = fb.1.1.IwAR%2Fabc ;_fbp=fb.1.1.2", {"fbp": "fb.1.1.2", "fbc": "fb.1.1.IwAR/abc"}),
        ("_fbp=; _fbc=; x_fbp=1; _fbpx=2", {}),
    ],
)
async def test_reads_the_pixels_cookies_as_a_browser_writes_them(shop: Shop, cookie: str, meta: Json) -> None:
    shop.django.reply(make_order())

    response = await shop.post("/api/orders", ORDER_REQUEST, headers={"cookie": cookie})

    assert response.status_code == 200
    assert shop.django.last.body["meta"] == {**meta, **PEER}


@pytest.mark.parametrize(
    ("headers", "address"),
    [
        (
            {
                "cf-connecting-ip": "198.51.100.1",
                "true-client-ip": "198.51.100.2",
                "x-forwarded-for": "198.51.100.3",
            },
            "198.51.100.1",
        ),
        ({"true-client-ip": "198.51.100.2", "x-forwarded-for": "198.51.100.3, 10.0.0.1"}, "198.51.100.2"),
        ({"x-forwarded-for": "198.51.100.3, 10.0.0.1"}, "198.51.100.3"),
        ({}, "10.1.2.3"),
    ],
)
async def test_takes_the_visitors_address_from_the_edge_first(
    shop: Shop, headers: dict[str, str], address: str
) -> None:
    shop.django.reply(make_order())

    await shop.post("/api/orders", ORDER_REQUEST, headers=headers)

    assert shop.django.last.body["meta"] == {"client_ip_address": address}


async def test_forwards_the_attempts_idempotency_key(shop: Shop) -> None:
    shop.django.reply(make_order())

    await shop.post("/api/orders", ORDER_REQUEST)
    assert "idempotency-key" not in shop.django.last.headers

    await shop.post("/api/orders", ORDER_REQUEST, headers={"idempotency-key": UUID})
    assert shop.django.last.headers["idempotency-key"] == UUID


@pytest.mark.parametrize("key", ["not-a-uuid", "0000-idem-key"])
async def test_refuses_a_malformed_idempotency_key(shop: Shop, key: str) -> None:
    response = await shop.post("/api/orders", ORDER_REQUEST, headers={"idempotency-key": key})

    assert response.status_code == 400
    assert shop.django.requests == []


@pytest.mark.parametrize(
    "body",
    [
        order_without("expectedTotal"),
        order_without("termsAccepted"),
        {**ORDER_REQUEST, "email": "not-an-email"},
        {**ORDER_REQUEST, "ga4": {"clientId": "GA1.1.123.456", "adUserData": True, "adPersonalization": True}},
        {**ORDER_REQUEST, "googleAds": {"gclid": "bad.click/id", "adUserData": True, "adPersonalization": True}},
    ],
    ids=["no total", "no consent to the terms", "a bad address", "a bad ga4 client", "a bad click id"],
)
async def test_refuses_an_order_django_would_refuse(shop: Shop, body: Json) -> None:
    assert (await shop.post("/api/orders", body)).status_code == 400
    assert shop.django.requests == []


async def test_returns_djangos_field_errors_for_the_checkout(shop: Shop) -> None:
    shop.django.reply({"phone": ["Enter a valid phone number."]}, 400)

    response = await shop.post("/api/orders", ORDER_REQUEST)

    assert (response.status_code, response.json()) == (400, {"phone": ["Enter a valid phone number."]})
    assert shop.event["order"] == {"created": False}


async def test_says_when_to_ask_again_while_a_payment_is_in_progress(shop: Shop) -> None:
    refusal = {"detail": "Από το Django.", "error": {"type": "invalid_order_data"}, "code": "payment_in_progress"}
    shop.django.reply(httpx.Response(409, json=refusal, headers={"retry-after": "10"}))

    response = await shop.post("/api/orders", ORDER_REQUEST)

    assert (response.status_code, response.json()) == (409, refusal)
    assert response.headers["retry-after"] == "10"


async def test_only_a_documented_5xx_keeps_its_body(shop: Shop) -> None:
    unchecked = {"detail": "Δοκιμάστε ξανά.", "code": "pickup_point_check_unavailable"}
    shop.django.reply(unchecked, 503)
    response = await shop.post("/api/orders", ORDER_REQUEST)
    assert (response.status_code, response.json()) == (503, unchecked)

    shop.django.reply({"detail": "stripe.error.APIConnectionError at /internal"}, 500)
    response = await shop.post("/api/orders", ORDER_REQUEST)
    assert response.status_code == 500
    assert "stripe.error" not in response.text


# --- cancelling it ---


async def test_cancels_the_order_of_a_guest_who_holds_its_uuid(shop: Shop) -> None:
    canceled = make_order(status="CANCELED")
    shop.django.reply(canceled)

    response = await shop.post(f"/api/orders/7/cancel?uuid={UUID}", {})

    assert response.json() == canceled
    assert (shop.django.last.method, shop.django.last.path) == ("POST", "/order/7/cancel")
    assert shop.django.last.query == {"uuid": UUID}


@pytest.mark.parametrize(("status", "reason"), [(400, "parcel_with_courier"), (503, "courier_unreachable")])
async def test_a_refusal_to_cancel_names_itself(shop: Shop, status: int, reason: str) -> None:
    refusal = {"detail": "The courier.", "error": {"type": reason}}
    shop.django.reply(refusal, status)

    response = await shop.post("/api/orders/7/cancel", {})

    assert (response.status_code, response.json()) == (status, refusal)


async def test_any_other_fault_of_a_cancel_stays_here(shop: Shop) -> None:
    shop.django.reply({"detail": "courier client crashed at /internal"}, 500)

    response = await shop.post("/api/orders/7/cancel", {})

    assert response.status_code == 500
    assert "/internal" not in response.text


# --- its documents ---


async def test_gives_the_owner_the_shipment_label(shop: Shop) -> None:
    shop.sign_in()
    shop.django.reply(httpx.Response(200, content=PDF, headers={"content-type": "application/pdf"}))

    response = await shop.get("/api/orders/7/shipment-label")

    assert response.content == PDF
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == 'attachment; filename="shipping-label-7.pdf"'
    assert shop.django.last.path == "/order/7/shipment_label"
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"


async def test_gives_nobody_else_the_shipment_label(shop: Shop) -> None:
    assert (await shop.get("/api/orders/7/shipment-label")).status_code == 401
    shop.sign_in()
    assert (await shop.get("/api/orders/abc/shipment-label")).status_code == 400
    assert shop.django.requests == []


async def test_gives_a_guest_the_specimen_of_the_order_they_hold(shop: Shop) -> None:
    shop.django.reply(httpx.Response(200, content=PDF, headers={"content-type": "application/pdf"}))

    response = await shop.get(f"/api/orders/7/specimen?uuid={UUID}")

    assert response.content == PDF
    assert response.headers["content-disposition"] == 'attachment; filename="specimen-7.pdf"'
    assert shop.django.last.path == "/order/7/specimen/download"
    assert shop.django.last.query == {"uuid": UUID}
    assert "authorization" not in shop.django.last.headers

    shop.sign_in()
    await shop.get("/api/orders/7/specimen")
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
    assert shop.django.last.query == {}


@pytest.mark.parametrize("url", ["/api/orders/7/specimen?uuid=not-a-uuid", "/api/orders/abc/specimen"])
async def test_refuses_a_specimen_of_no_order(shop: Shop, url: str) -> None:
    assert (await shop.get(url)).status_code == 400
    assert shop.django.requests == []


@pytest.mark.parametrize("status", [403, 404, 429])
async def test_keeps_djangos_refusal_of_a_specimen(shop: Shop, status: int) -> None:
    shop.django.reply({"detail": "refused"}, status)

    assert (await shop.get("/api/orders/7/specimen")).status_code == status


async def test_a_pdf_without_bytes_is_a_fault(shop: Shop) -> None:
    shop.django.reply(httpx.Response(200, headers={"content-type": "application/pdf"}))

    assert (await shop.get("/api/orders/7/specimen")).status_code == 502


# --- withdrawing from it ---

STATEMENT: Json = {
    "orderId": 3,
    "email": "maria@example.com",
    "key": UUID,
    "fullName": "Μαρία Παπαδοπούλου",
    "lines": [{"item": 11, "quantity": 1}],
}
OWNED_STATEMENT = {name: value for name, value in STATEMENT.items() if name != "email"}


async def test_sends_a_guests_statement_without_any_session(shop: Shop) -> None:
    shop.sign_in()
    recorded = sample(schemas.CreateOrderWithdrawalResponse)
    shop.django.reply(recorded, 201)

    response = await shop.post("/api/orders/withdrawal", STATEMENT)

    assert (response.status_code, response.json()) == (200, recorded)
    assert (shop.django.last.method, shop.django.last.path) == ("POST", "/order/withdrawal")
    # The reason is never required: Django is sent an empty one.
    assert shop.django.last.body == {**STATEMENT, "reason": ""}
    assert "authorization" not in shop.django.last.headers


async def test_sends_an_owners_statement_with_their_token(shop: Shop) -> None:
    assert (await shop.post("/api/orders/withdrawal", OWNED_STATEMENT)).status_code == 401
    assert shop.django.requests == []

    shop.sign_in()
    shop.django.reply(sample(schemas.CreateOrderWithdrawalResponse), 201)
    await shop.post("/api/orders/withdrawal", {**OWNED_STATEMENT, "reason": "Άλλαξα γνώμη"})

    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
    assert shop.django.last.body == {**OWNED_STATEMENT, "reason": "Άλλαξα γνώμη"}


@pytest.mark.parametrize(
    "change",
    [
        {"key": "once"},
        {"fullName": ""},
        {"lines": [{"item": 11, "quantity": 0}]},
        {"reason": "α" * 1001},
    ],
)
async def test_refuses_a_statement_that_is_none(shop: Shop, change: Json) -> None:
    assert (await shop.post("/api/orders/withdrawal", {**STATEMENT, **change})).status_code == 400
    assert shop.django.requests == []


async def test_opens_a_guests_order_by_its_number_and_email(shop: Shop) -> None:
    shop.sign_in()
    eligibility = sample(schemas.LookupOrderWithdrawalResponse)
    shop.django.reply(eligibility)

    response = await shop.post("/api/orders/withdrawal/lookup", {"orderId": 3, "email": "maria@example.com"})

    assert response.json() == eligibility
    assert shop.django.last.path == "/order/withdrawal/lookup"
    assert "authorization" not in shop.django.last.headers


@pytest.mark.parametrize(
    "body",
    [
        {"orderId": 3},
        {"orderId": 3, "email": "maria"},
        {"email": "maria@example.com"},
        {"orderId": 0, "email": "maria@example.com"},
    ],
)
async def test_refuses_a_lookup_that_names_no_order(shop: Shop, body: Json) -> None:
    assert (await shop.post("/api/orders/withdrawal/lookup", body)).status_code == 400
    assert shop.django.requests == []


@pytest.mark.parametrize(
    ("url", "path"),
    [
        ("/api/orders/7", "/order/7"),
        ("/api/orders/7/withdrawal-eligibility", "/order/7/withdrawal-eligibility"),
        ("/api/orders/7/withdrawals", "/order/7/withdrawals"),
    ],
)
async def test_only_a_signed_in_owner_reads_it(shop: Shop, url: str, path: str) -> None:
    assert (await shop.get(url)).status_code == 401
    assert shop.django.requests == []

    shop.sign_in()
    assert (await shop.get(url.replace("7", "abc", 1))).status_code == 400
    assert shop.django.requests == []

    refusal = {"detail": "No order with these details can be withdrawn from.", "code": "withdrawal_not_available"}
    shop.django.reply(refusal, 404)
    response = await shop.get(url)

    assert (response.status_code, response.json()) == (404, refusal)
    assert shop.django.last.path == path
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
