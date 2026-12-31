"""Newsletters and marketing email: subscribing, confirming, the shopper's topics and the opt-out."""

from typing import Any

import httpx
import pytest

from app.shared.i18n.newsletter_consent import newsletter_consent_text
from tests.accounts.conftest import Browser, FakeDjango, body_of, refusal, url_of
from tests.accounts.fixtures import Json, make_user_subscription

NEWSLETTER = "/api/subscriptions/newsletter"
UPSTREAM = "http://backend.test/api/v1/user/subscription"
EMAILS_UPSTREAM = "http://backend.test/api/v1/emails/unsubscribe"
TOKEN = "a" * 64
VISITOR = {"email": "visitor@example.com", "consent": True}
# Django's 202 body: a `status` always rides with the `detail`.
PENDING = {"detail": "Check your inbox.", "status": "pending_confirmation"}
FROM_THE_EDGE = {
    "cf-connecting-ip": "203.0.113.9",
    "x-origin-verify": "edge-secret",
    "user-agent": "Mozilla/5.0 (Test)",
    "x-forwarded-host": "evil.example",
}


def methods(django: FakeDjango) -> list[str]:
    return [request.method for request in django.requests]


# --- whether a form is offered ---


async def test_reads_whether_the_store_has_a_newsletter(django: FakeDjango, browser: Browser) -> None:
    django.reply({"available": True, "name": "Νέα"})

    response = await browser.get(NEWSLETTER, headers={"x-forwarded-host": "evil.example"})

    assert response.json() == {"available": True, "name": "Νέα"}
    assert response.headers["cache-control"] == "s-maxage=60, stale-while-revalidate=600"
    assert (django.last.method, url_of(django.last)) == ("GET", f"{UPSTREAM}/newsletter")
    assert django.last.url.query == b""
    # The answer is per store, so Django must see this one's host.
    assert django.last.headers["x-forwarded-host"] == "shop.test"


async def test_keeps_each_newsletters_answer_apart(django: FakeDjango, browser: Browser) -> None:
    django.reply(lambda request: {"available": True, "name": request.url.params.get("topic", "default")})

    names = [
        (await browser.get(f"{NEWSLETTER}{query}")).json()["name"] for query in ("", "?topic=7", "?topic=8", "?topic=7")
    ]

    assert names == ["default", "7", "8", "7"]
    # The second reader of a newsletter is answered from the cache.
    assert len(django.requests) == 3


async def test_refuses_a_topic_that_is_no_number(django: FakeDjango, browser: Browser) -> None:
    assert (await browser.get(f"{NEWSLETTER}?topic=weekly")).status_code == 400
    assert django.requests == []


# --- subscribing ---


@pytest.mark.parametrize("locale", ["el", "en"])
async def test_adds_the_consent_sentence_in_the_requests_language(
    django: FakeDjango, browser: Browser, locale: str
) -> None:
    django.store["availableLocales"] = ["el", "en"]
    django.reply(PENDING)

    response = await browser.post(
        NEWSLETTER,
        # A record the browser composed would be only as trustworthy as the browser.
        {**VISITOR, "consentText": "I agree to nothing in particular.", "name": "Nothing at all"},
        headers={"x-language": locale},
    )

    assert response.status_code == 200
    assert response.json() == PENDING
    assert methods(django) == ["POST"]
    assert url_of(django.last) == f"{UPSTREAM}/newsletter"
    assert body_of(django.last) == {**VISITOR, "consentText": newsletter_consent_text(locale)}


async def test_tells_django_who_the_visitor_is(django: FakeDjango, browser: Browser) -> None:
    """Django records the IP as part of the consent, and throttles by it."""
    django.reply(PENDING)

    await browser.post(NEWSLETTER, VISITOR, headers=FROM_THE_EDGE)

    sent = django.last.headers
    assert sent["x-real-ip"] == "203.0.113.9"
    assert sent["x-origin-verify"] == "edge-secret"
    assert sent["user-agent"] == "Mozilla/5.0 (Test)"
    assert sent["x-forwarded-host"] == "shop.test"


async def test_asks_for_the_name_of_a_named_newsletter_and_stores_a_sentence_with_it(
    django: FakeDjango, browser: Browser
) -> None:
    django.reply(lambda request: {"available": True, "name": "Εβδομαδιαίο"} if request.method == "GET" else PENDING)

    response = await browser.post(NEWSLETTER, {**VISITOR, "topic": 7}, headers=FROM_THE_EDGE)

    assert response.status_code == 200
    read, post = django.requests
    assert (read.method, dict(read.url.params)) == ("GET", {"topic": "7"})
    assert read.headers["x-language"] == "el"
    assert read.headers["x-real-ip"] == "203.0.113.9"
    assert body_of(post) == {**VISITOR, "topic": 7, "consentText": newsletter_consent_text("el", "Εβδομαδιαίο")}
    assert "«Εβδομαδιαίο»" in body_of(post)["consentText"]


@pytest.mark.parametrize("availability", [{"available": False, "name": None}, {"available": True, "name": None}])
async def test_refuses_an_unavailable_newsletter_as_django_does_and_posts_nothing(
    django: FakeDjango, browser: Browser, availability: Json
) -> None:
    django.reply(availability)

    response = await browser.post(NEWSLETTER, {**VISITOR, "topic": 9})

    assert response.status_code == 404
    assert response.json()["code"] == "newsletter_unavailable"
    assert methods(django) == ["GET"]


@pytest.mark.parametrize("topic", ["weekly", "7", 0, 1.5])
async def test_refuses_what_is_no_topic(django: FakeDjango, browser: Browser, topic: Any) -> None:
    assert (await browser.post(NEWSLETTER, {**VISITOR, "topic": topic})).status_code == 400
    assert django.requests == []


async def test_refuses_what_is_no_address(django: FakeDjango, browser: Browser) -> None:
    assert (await browser.post(NEWSLETTER, {"email": "not-an-email", "consent": True})).status_code == 400
    assert django.requests == []


@pytest.mark.parametrize("status", [400, 404, 429])
async def test_returns_djangos_refusal_with_its_body(django: FakeDjango, browser: Browser, status: int) -> None:
    django.reply(refusal(status, {"detail": "nope"}))

    response = await browser.post(NEWSLETTER, VISITOR)

    assert response.status_code == status
    assert response.json() == {"detail": "nope"}


async def test_answers_422_to_an_answer_without_a_status(django: FakeDjango, browser: Browser) -> None:
    django.reply({"detail": "Check your inbox."})

    assert (await browser.post(NEWSLETTER, VISITOR)).status_code == 422


# --- the sentence kept as the proof of consent ---


@pytest.mark.parametrize(
    ("locale", "newsletter", "sentence"),
    [
        (
            "el",
            None,
            "Θέλω να λαμβάνω το ενημερωτικό δελτίο του καταστήματος με νέα προϊόντα και προσφορές. "
            "Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την Πολιτική Απορρήτου.",
        ),
        (
            "en",
            None,
            "I want to receive the store's newsletter with new products and offers. "
            "I can unsubscribe at any time. Read the Privacy Policy.",
        ),
        (
            "el",
            "Συνταγές",
            "Θέλω να λαμβάνω το ενημερωτικό δελτίο «Συνταγές» του καταστήματος. "
            "Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την Πολιτική Απορρήτου.",
        ),
        (
            "en",
            "Συνταγές",
            "I want to receive the store's newsletter “Συνταγές”. "
            "I can unsubscribe at any time. Read the Privacy Policy.",
        ),
    ],
)
def test_keeps_the_consent_sentence_word_for_word(locale: str, newsletter: str | None, sentence: str) -> None:
    """These exact words are what the form's label shows; an unknown language is answered in the default one."""
    assert newsletter_consent_text(locale, newsletter) == sentence
    assert newsletter_consent_text("xx", newsletter) == newsletter_consent_text("el", newsletter)


# --- links from an email ---


async def test_confirms_a_subscription_with_the_visitors_identity(django: FakeDjango, browser: Browser) -> None:
    django.reply({"status": "confirmed", "topic": "News"})

    response = await browser.post(f"/api/subscriptions/confirm/{TOKEN}", headers=FROM_THE_EDGE)

    assert response.json() == {"status": "confirmed", "topic": "News"}
    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/confirm/{TOKEN}")
    assert django.last.headers["x-real-ip"] == "203.0.113.9"


@pytest.mark.parametrize("status", [400, 410])
async def test_says_which_way_a_confirmation_failed(django: FakeDjango, browser: Browser, status: int) -> None:
    django.reply(refusal(status, {"detail": "nope"}))

    response = await browser.post(f"/api/subscriptions/confirm/{TOKEN}")

    assert response.status_code == status
    assert response.json() == {"detail": "nope"}


@pytest.mark.parametrize("suffix", ["", "/all"])
async def test_opts_out_with_the_token_and_answers_204(django: FakeDjango, browser: Browser, suffix: str) -> None:
    django.reply(httpx.Response(200))

    response = await browser.post(f"/api/emails/unsubscribe/{TOKEN}{suffix}")

    assert response.status_code == 204
    assert (django.last.method, url_of(django.last)) == ("POST", f"{EMAILS_UPSTREAM}/{TOKEN}{suffix}")


async def test_says_that_an_opt_out_link_is_invalid(django: FakeDjango, browser: Browser) -> None:
    refused = {"detail": "nope", "code": "unsubscribe_token_invalid"}
    django.reply(refusal(400, refused))

    response = await browser.post(f"/api/emails/unsubscribe/{TOKEN}")

    assert response.status_code == 400
    assert response.json() == refused


@pytest.mark.parametrize(
    "path", ["/api/emails/unsubscribe/{}", "/api/emails/unsubscribe/{}/all", "/api/subscriptions/confirm/{}"]
)
async def test_a_token_never_becomes_a_path_at_django(django: FakeDjango, browser: Browser, path: str) -> None:
    django.reply(httpx.Response(200, json={"status": "confirmed"}))

    await browser.post(path.format("a%3Fb%23c"))
    await browser.post(path.format("..%2Faccount"))

    assert [request.url.raw_path.decode().rpartition("a%3Fb%23c")[1] for request in django.requests] == ["a%3Fb%23c"]


# --- the signed-in shopper's topics ---


async def test_subscribes_through_the_topics_own_action(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    pending = make_user_subscription(7, status="PENDING")
    django.reply(pending)

    response = await browser.post("/api/subscriptions/topics/7/subscribe")

    assert response.status_code == 200
    assert response.json() == pending
    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/topic/7/subscribe")
    assert django.last.headers["authorization"] == "Bearer knox-1"


async def test_refuses_a_topic_id_that_is_no_number(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()

    assert (await browser.post("/api/subscriptions/topics/abc/subscribe")).status_code == 400
    assert django.requests == []


async def test_ends_a_subscription(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(httpx.Response(204))

    response = await browser.ask("DELETE", "/api/subscriptions/user/4")

    assert response.status_code == 204
    assert (django.last.method, url_of(django.last)) == ("DELETE", f"{UPSTREAM}/4")
