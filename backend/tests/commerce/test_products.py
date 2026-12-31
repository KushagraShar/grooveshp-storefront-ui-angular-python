"""The catalogue: a product, its reviews, its offers and its alerts."""

from datetime import UTC, datetime, timedelta

import pytest

from app.schemas import django as schemas
from tests.commerce.samples import Json, page_of, sample
from tests.commerce.shop import Shop

VISITOR = {"user-agent": "Mozilla/5.0 (iPhone) Safari/604.1", "cf-connecting-ip": "203.0.113.9"}


@pytest.mark.parametrize("category", [3, None])
async def test_serves_a_product_with_or_without_a_category(shop: Shop, category: int | None) -> None:
    """Django keeps a product whose category was deleted; its page must render."""
    product = sample(schemas.RetrieveProductResponse, id=42, category=category)
    shop.django.reply(product)

    response = await shop.get("/api/products/42")

    assert response.json() == product
    assert shop.django.last.path == "/product/42"


@pytest.mark.parametrize(
    ("url", "path", "drifted"),
    [
        ("/api/products/42/variants", "/product/42/variants", {"axes": []}),
        ("/api/products/42/price-history", "/product/42/price-history", {"currency": "EUR"}),
        ("/api/products/42/reviews", "/product/42/reviews", {"results": "not-a-list"}),
        ("/api/products/brands/all", "/product/brand/all", [{"id": 3}]),
    ],
)
async def test_asks_as_the_callers_store_and_checks_the_answer(shop: Shop, url: str, path: str, drifted: Json) -> None:
    shop.django.reply(drifted)
    response = await shop.get(url, headers={"x-forwarded-host": "evil.example"})
    assert response.status_code == 422
    assert shop.logged("validation:response")
    assert shop.django.last.path == path
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"

    shop.django.reply({"detail": "Not found."}, 404)
    response = await shop.get(url)
    assert (response.status_code, response.json()) == (404, {"detail": "Not found."})

    shop.django.reply({"detail": "db: connection refused at 10.0.0.5"}, 503)
    response = await shop.get(url)
    assert response.status_code == 503
    assert "10.0.0.5" not in response.text


@pytest.mark.parametrize(
    "url",
    [
        "/api/products/abc",
        "/api/products/abc/variants",
        "/api/products/abc/price-history",
        "/api/products/abc/reviews",
        "/api/products/42/reviews?ordering=password",
        "/api/promotions/product/two",
        # It would make cache entries for a language the platform does not serve.
        "/api/promotions?languageCode=xx",
        "/api/shipping/product/two",
    ],
)
async def test_refuses_what_names_nothing(shop: Shop, url: str) -> None:
    assert (await shop.get(url)).status_code == 400
    assert shop.django.requests == []


async def test_forwards_the_page_and_the_order_of_the_reviews(shop: Shop) -> None:
    shop.django.reply(page_of())

    response = await shop.get("/api/products/42/reviews?ordering=-rate,-createdAt&page=2&pageSize=6")

    assert response.status_code == 200
    query = shop.django.last.query
    assert (query["ordering"], query["page"], query["pageSize"]) == ("-rate,-createdAt", "2", "6")


# --- views ---


async def test_counts_a_view_as_the_visitors(shop: Shop) -> None:
    """Django throttles by visitor: counted as this server, every one would share a bucket."""
    # An answer nobody reads is not checked either.
    shop.django.reply({"id": 42, "viewCount": 7})

    response = await shop.post("/api/products/42/update-view-count", headers=VISITOR)

    assert (response.status_code, response.content) == (204, b"")
    sent = shop.django.last
    assert (sent.method, sent.path) == ("POST", "/product/42/update_view_count")
    assert sent.headers["user-agent"] == VISITOR["user-agent"]
    assert sent.headers["x-real-ip"] == VISITOR["cf-connecting-ip"]

    shop.django.reply({"detail": "Request was throttled."}, 429)
    response = await shop.post("/api/products/42/update-view-count", headers=VISITOR)
    assert (response.status_code, response.json()) == (429, {"detail": "Request was throttled."})


async def test_counts_no_view_of_no_product(shop: Shop) -> None:
    assert (await shop.post("/api/products/abc/update-view-count")).status_code == 400
    assert shop.django.requests == []


# --- alerts ---


async def test_confirms_an_alert_by_the_token_as_the_link_holds_it(shop: Shop) -> None:
    confirmed = {"status": "confirmed", "kind": "price_drop"}
    shop.django.reply(confirmed)

    response = await shop.post("/api/products/alerts/confirm/Zm9v%3A1k2j3h%3Aabc-DEF_123")
    assert response.json() == confirmed
    assert (shop.django.last.method, shop.django.last.path) == (
        "POST",
        "/product/alert/confirm/Zm9v%3A1k2j3h%3Aabc-DEF_123",
    )

    # Encoded again, so Django decodes it to the literal token and never to a path.
    await shop.post("/api/products/alerts/confirm/..%252Faccount")
    assert shop.django.last.path == "/product/alert/confirm/..%252Faccount"
    # A token has no slash, encoded or not.
    assert (await shop.post("/api/products/alerts/confirm/..%2Faccount")).status_code == 404
    assert len(shop.django.requests) == 2


@pytest.mark.parametrize("status", [400, 410])
async def test_says_why_an_alert_was_not_confirmed(shop: Shop, status: int) -> None:
    shop.django.reply({"code": "confirmation_expired"}, status)

    response = await shop.post("/api/products/alerts/confirm/token")

    assert (response.status_code, response.json()) == (status, {"code": "confirmation_expired"})


async def test_an_alert_is_a_guests_or_the_shoppers_own(shop: Shop) -> None:
    asked = {"kind": "restock", "product": 4, "email": "maria@example.com"}
    shop.django.reply({"detail": "x"}, 400)

    await shop.post("/api/products/alerts", asked)
    assert "authorization" not in shop.django.last.headers

    shop.sign_in()
    await shop.post("/api/products/alerts", asked)
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"


# --- offers ---


async def test_asks_for_the_offers_in_the_pages_language(shop: Shop) -> None:
    shop.django.reply([])

    assert (await shop.get("/api/promotions?languageCode=en")).json() == []
    assert (shop.django.last.path, shop.django.last.query) == ("/promotion", {"languageCode": "en"})

    await shop.get("/api/promotions/product/2?languageCode=en")
    assert (shop.django.last.path, shop.django.last.query) == ("/promotion/product/2", {"languageCode": "en"})


@pytest.mark.parametrize(("seconds", "kept"), [(290, False), (600, True), (None, True)])
async def test_keeps_no_offer_that_ends_before_the_entry_does(shop: Shop, seconds: int | None, kept: bool) -> None:
    ends = (datetime.now(UTC) + timedelta(seconds=seconds)).isoformat() if seconds is not None else None
    offer = sample(schemas.ProductPromotion, validUntil=ends)
    shop.django.reply([offer])

    response = await shop.get("/api/promotions/product/2")
    assert response.json() == [offer]
    assert response.headers["cache-control"] == ("max-age=300" if kept else "no-store")

    await shop.get("/api/promotions/product/2")
    assert len(shop.django.requests) == (1 if kept else 2)


# --- the shopper's review ---


async def test_a_product_without_the_shoppers_review_answers_nothing(shop: Shop) -> None:
    assert (await shop.get("/api/products/reviews/4/user-product-review")).status_code == 401

    shop.sign_in()
    shop.django.reply({"detail": "Not found."}, 404)
    assert (await shop.get("/api/products/reviews/4/user-product-review")).status_code == 204

    shop.django.reply({"detail": "No."}, 403)
    assert (await shop.get("/api/products/reviews/4/user-product-review")).status_code == 403
