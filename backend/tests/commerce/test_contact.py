"""What a visitor sends the store: a message, its attachment, feedback. And what the store says of itself."""

from collections.abc import AsyncIterator

import pytest

from app.schemas import django as schemas
from app.settings import get_settings
from tests.commerce.samples import Json, page_of, sample
from tests.commerce.shop import Shop

FORM = {"content-type": "multipart/form-data; boundary=x"}


async def upload(shop: Shop, size: int, **headers: str):
    return await shop.post(
        "/api/contact/attachment", content=b"\1" * size, headers={**FORM, "content-length": str(size), **headers}
    )


async def test_streams_an_attachment_to_the_store(shop: Shop) -> None:
    shop.django.reply({"uuid": "a1"}, 201)

    response = await upload(
        shop, 2048, **{"x-language": "en", "x-forwarded-host": "evil.example", "x-internal-token": "from-the-visitor"}
    )

    assert (response.status_code, response.json()) == (201, {"uuid": "a1"})
    sent = shop.django.last
    assert (sent.method, sent.path, sent.content) == ("POST", "/contact/attachment", b"\1" * 2048)
    assert sent.headers["content-type"] == FORM["content-type"]
    assert sent.headers["x-forwarded-host"] == "shop.test"
    assert sent.headers["x-forwarded-proto"] == "https"
    assert sent.headers["x-language"] == "en"
    # The proof is this server's, whatever the visitor sent, and stays between it and Django.
    assert sent.headers["x-internal-token"] == "shared-secret"
    assert "shared-secret" not in str(response.headers) + response.text


async def test_relays_a_refusal_as_written_and_a_fault_without_its_body(shop: Shop) -> None:
    shop.django.reply({"file": ["Unsupported type."]}, 400)
    response = await upload(shop, 16)
    assert (response.status_code, response.json()) == (400, {"file": ["Unsupported type."]})

    shop.django.reply({"detail": "a stack trace"}, 500)
    response = await upload(shop, 16)
    assert response.status_code == 500
    assert "a stack trace" not in response.text


async def test_refuses_an_attachment_that_says_it_is_too_large(shop: Shop, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CONTACT_ATTACHMENT_MAX_BYTES", "100")
    get_settings.cache_clear()
    shop.django.reply({"uuid": "a1"}, 201)

    assert (await upload(shop, 100)).status_code == 201
    assert (await upload(shop, 101)).status_code == 413
    assert len(shop.django.requests) == 1

    async def chunks() -> AsyncIterator[bytes]:
        for _ in range(5):
            yield b"\1" * 100

    # A chunked body declares none: Django measures what it writes.
    response = await shop.post("/api/contact/attachment", content=chunks(), headers=FORM)
    assert response.status_code == 201
    assert len(shop.django.last.content) == 500


FEEDBACK: Json = {
    "rating": 5,
    "category": "products",
    "message": "The checkout was smooth and the delivery arrived early.",
    "name": "Maria",
    "email": "maria@example.com",
}


async def test_files_feedback_with_the_callers_store(shop: Shop) -> None:
    shop.django.reply(sample(schemas.CreateFeedbackResponse, **FEEDBACK))

    response = await shop.post("/api/feedback", FEEDBACK, headers={"x-forwarded-host": "evil.example"})

    assert response.status_code == 200
    assert response.json().items() >= FEEDBACK.items()
    assert (shop.django.last.path, shop.django.last.body) == ("/feedback", FEEDBACK)
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"


async def test_takes_feedback_without_a_name(shop: Shop) -> None:
    anonymous = {"rating": 4, "category": "general", "message": "Nice store overall, keep it up team.", "email": ""}
    shop.django.reply(sample(schemas.CreateFeedbackResponse, **anonymous))

    assert (await shop.post("/api/feedback", anonymous)).status_code == 200
    assert shop.django.last.body == anonymous


async def test_refuses_feedback_django_would_refuse(shop: Shop) -> None:
    assert (await shop.post("/api/feedback", {**FEEDBACK, "rating": 9})).status_code == 400
    assert shop.django.requests == []

    shop.django.reply({"nonFieldErrors": ["spam"]}, 400)
    response = await shop.post("/api/feedback", FEEDBACK)
    assert (response.status_code, response.json()) == (400, {"nonFieldErrors": ["spam"]})


async def test_lists_every_region_the_store_delivers_to(shop: Shop) -> None:
    shop.django.reply(page_of())

    await shop.get("/api/regions?country=GR&shippable=true")

    assert shop.django.last.path == "/region"
    query = shop.django.last.query
    # The whole list, not Django's first page of twelve.
    assert (query["country"], query["shippable"], query["pageSize"]) == ("GR", "true", "100")


async def test_publishes_the_seller_of_the_store_that_was_asked(shop: Shop) -> None:
    """A mix-up here would publish another company's VAT number as the seller's."""
    identity = sample(schemas.MerchantLegalIdentity, vatId="EL123456789")
    shop.django.reply(identity)

    response = await shop.get(
        "/api/tenant/legal-identity", headers={"host": "other.test", "x-forwarded-host": "evil.example"}
    )

    assert response.json() == identity
    assert shop.django.last.path == "/tenant/legal-identity"
    assert shop.django.last.headers["x-forwarded-host"] == "other.test"

    del identity["vatId"]
    shop.django.reply(identity)
    assert (await shop.get("/api/tenant/legal-identity")).status_code == 422
