"""Counting, forms, texts, countries and the probes."""

from typing import Any

import httpx
import pytest

from app.core.storage import cache_storage
from app.schemas import django as schemas
from tests.commerce.samples import OTHER_UUID, Json, page_of, sample
from tests.commerce.shop import Sent, set_cookies
from tests.core.site import HOST, OTHER_HOST, Upstreams, Visitor

# --- the probes ---


async def test_the_probes_answer_without_a_store(visitor: Visitor, lines: list[Json]) -> None:
    health = await visitor.get("/_health", host="10.0.0.5")
    assert (health.json(), health.headers["cache-control"]) == ({"status": "ok"}, "no-store")
    lines.clear()
    assert (await visitor.get("/api/_alive", host="10.0.0.5")).json() == {"ok": True}
    # Asked every few seconds, all day.
    assert lines == []


async def test_an_open_page_learns_that_a_newer_build_is_served(visitor: Visitor, site: Upstreams) -> None:
    await visitor.get("/cart")
    (context,) = site.contexts
    answer = await visitor.get("/api/_build")
    assert (answer.json(), answer.headers["cache-control"]) == ({"id": context["buildId"]}, "no-store")


# --- cookie decisions ---

CONSENT = "/api/analytics/cookie-consent"


async def test_a_decision_on_the_cookies_is_logged(visitor: Visitor, lines: list[Json]) -> None:
    await visitor.post(CONSENT, {"event": "banner_shown"})
    assert lines[-1]["cookies"] == {"event": "banner_shown"}
    await visitor.post(CONSENT, {"event": "consent_decision", "decision": "accept_partial", "enabledIds": ["a", "b"]})
    assert lines[-1]["cookies"] == {
        "event": "consent_decision",
        "decision": "accept_partial",
        "enabled_ids": ["a", "b"],
        "enabled_count": 2,
    }


@pytest.mark.parametrize("body", [{}, {"event": "other"}, {"event": "consent_decision", "decision": "maybe"}])
async def test_a_decision_that_is_none_is_refused(visitor: Visitor, body: Json) -> None:
    response = await visitor.post(CONSENT, body)
    assert (response.status_code, response.json()["message"]) == (400, "Validation failed")
    assert response.json()["data"]["issues"]


async def test_a_visitor_decides_thirty_times_a_minute_in_each_store(visitor: Visitor) -> None:
    shown = {"event": "banner_shown"}
    statuses = [(await visitor.post(CONSENT, shown)).status_code for _ in range(31)]
    assert statuses == [204] * 30 + [429]
    assert (await visitor.post(CONSENT, shown, host=OTHER_HOST)).status_code == 204


# --- recommendations ---

EVENT = "/api/analytics/recommendation-event"


@pytest.fixture
def impression(site: Upstreams) -> Json:
    site.answers["/recommendations/events"] = sample(schemas.ApiV1RecommendationsEventsCreateResponse)
    return sample(schemas.ApiV1RecommendationsEventsCreateBody)


async def test_a_showing_is_counted_with_the_carts_identity(
    visitor: Visitor, site: Upstreams, impression: Json
) -> None:
    visitor.sign_in()
    visitor.cookies["cart-id"] = OTHER_UUID
    response = await visitor.post(EVENT, impression)
    assert (response.status_code, response.json()) == (202, site.answers["/recommendations/events"])
    (call,) = site.calls_to("/recommendations/events")
    assert (call.headers["x-cart-id"], call.headers["authorization"]) == (OTHER_UUID, "Bearer knox-1")


async def test_an_unknown_event_reaches_nobody(visitor: Visitor, site: Upstreams, impression: Json) -> None:
    assert (await visitor.post(EVENT, {**impression, "surface": "moon"})).status_code == 400
    assert site.calls_to("/recommendations/events") == []


async def test_a_store_without_suggestions_counts_none(visitor: Visitor, site: Upstreams, impression: Json) -> None:
    site.switch_off("productSuggestions")
    assert (await visitor.post(EVENT, impression)).status_code == 404
    assert site.calls_to("/recommendations/events") == []


# --- forms ---

FORM = "/api/forms/answers"
ANSWER: Json = {
    "answerId": "6f0c3c0e-6a51-4d0a-9d3e-0b8f3f1f9c11",
    "document": "page:quote",
    "version": 7,
    "form": "form_1",
    "locale": "el",
    "path": "/quote",
    "values": {"full_name": "Μαρία Π.", "topic": ["topic_b"], "news": True, "pieces": 2, "left": None},
    "trap": "",
}
TAKEN = {"answerId": ANSWER["answerId"]}


class Form:
    """A form of a page the merchant built, and Django taking its answers."""

    def __init__(self, visitor: Visitor, site: Upstreams) -> None:
        self._visitor = visitor
        self._site = site
        self.reply(TAKEN)

    def reply(self, answer: Any) -> None:
        self._site.answers["/forms/answers"] = answer

    async def send(self, customer: int | None = None, **changes: Any) -> httpx.Response:
        return await self._visitor.post(FORM, {**ANSWER, **changes, "customer": customer})

    @property
    def calls(self) -> list[Sent]:
        return self._site.calls_to("/forms/answers")

    @property
    def senders(self) -> list[str | None]:
        return [call.headers.get("authorization") for call in self.calls]


@pytest.fixture
def form(visitor: Visitor, site: Upstreams) -> Form:
    return Form(visitor, site)


async def test_an_answer_goes_to_django_whole(form: Form) -> None:
    response = await form.send()
    assert (response.status_code, response.json()) == (200, TAKEN)
    assert [call.body for call in form.calls] == [ANSWER]
    assert form.senders == [None]


async def test_a_signed_in_customer_is_named(form: Form, visitor: Visitor) -> None:
    visitor.sign_in(user_id=6)
    await form.send(customer=6)
    assert form.senders == ["Bearer knox-1"]


async def test_what_one_customer_typed_never_goes_under_anothers_name(form: Form, visitor: Visitor) -> None:
    visitor.sign_in(user_id=6)
    response = await form.send(customer=5)
    assert (response.status_code, response.json()) == (409, {"code": "form_other_customer"})
    assert form.calls == []


@pytest.mark.parametrize(("signed_in", "typed_by"), [(6, None), (None, 6)])
async def test_what_a_guest_typed_or_a_customer_who_left_goes_as_nobodys(
    form: Form, visitor: Visitor, signed_in: int | None, typed_by: int | None
) -> None:
    if signed_in:
        visitor.sign_in(user_id=signed_in)
    assert (await form.send(customer=typed_by)).json() == TAKEN
    assert form.senders == [None]


async def test_a_sign_in_django_ended_loses_the_customer_and_not_the_answer(form: Form, visitor: Visitor) -> None:
    visitor.sign_in(user_id=6)
    ended = httpx.Response(401, json={"detail": "Invalid token."})
    form.reply(lambda call: ended if "authorization" in call.headers else TAKEN)
    assert (await form.send(customer=6)).json() == TAKEN
    assert form.senders == ["Bearer knox-1", None]


async def test_any_other_refusal_is_djangos_word_and_nothing_is_sent_twice(form: Form, visitor: Visitor) -> None:
    visitor.sign_in(user_id=6)
    refusal = {"values": {"full_name": ["Συμπληρώστε το."]}, "code": "required"}
    form.reply(httpx.Response(400, json=refusal))
    response = await form.send(customer=6)
    assert (response.status_code, response.json(), len(form.calls)) == (400, refusal, 1)


async def test_a_store_that_can_keep_no_more_says_so_and_no_other_fault_does(form: Form) -> None:
    full = {"detail": "Επικοινωνήστε αλλιώς.", "code": "form_answers_full"}
    form.reply(httpx.Response(503, json=full))
    response = await form.send()
    assert (response.status_code, response.json()) == (503, full)
    form.reply(httpx.Response(503, json={"detail": "psycopg: secret", "code": "x"}))
    fault = await form.send()
    assert (fault.status_code, "psycopg" in fault.text) == (503, False)


@pytest.mark.parametrize("wrong", [{"version": 0}, {"answerId": "x"}, {"values": {"full_name": {"a": 1}}}])
async def test_an_answer_that_is_none_reaches_nobody(form: Form, wrong: Json) -> None:
    assert (await form.send(**wrong)).status_code == 400
    assert form.calls == []


async def test_an_answer_is_as_long_as_django_takes(form: Form) -> None:
    assert (await form.send(values={"full_name": "x" * 127 * 1024})).status_code == 200
    assert (await form.send(values={"full_name": "x" * 128 * 1024})).status_code == 413
    assert len(form.calls) == 1


# --- the store's texts ---


async def test_a_text_comes_in_the_language_of_the_page(visitor: Visitor, site: Upstreams) -> None:
    site.answers["/content-page/privacy-policy"] = page = sample(schemas.RetrieveContentPageResponse)
    for _ in range(2):
        response = await visitor.get("/api/content-pages/privacy-policy", headers={"x-language": "en"})
        assert response.json() == {"page": page}
    (call,) = site.calls_to("/content-page/privacy-policy")
    assert (call.headers["x-language"], call.headers["x-forwarded-host"]) == ("en", HOST)


async def test_a_text_that_is_not_written_is_no_failure(visitor: Visitor, lines: list[Json]) -> None:
    response = await visitor.get("/api/content-pages/returns")
    assert (response.status_code, response.json()) == (200, {"page": None})
    assert {line["level"] for line in lines} == {"info"}


@pytest.mark.parametrize(
    ("failure", "status"),
    [(httpx.Response(503), 503), (lambda _: _refused(), 500), ({"not": "a page"}, 422)],
)
async def test_an_outage_is_not_read_as_a_missing_text(
    visitor: Visitor, site: Upstreams, failure: Any, status: int
) -> None:
    site.answers["/content-page/returns"] = failure
    assert (await visitor.get("/api/content-pages/returns")).status_code == status
    assert await cache_storage().get_keys("nitro:handlers:ContentPageDetailViewSet") == []


def _refused() -> httpx.Response:
    raise httpx.ConnectError("refused")


@pytest.mark.parametrize(("slug", "calls"), [("terms", 2), ("privacy", 2), ("returns", 1), ("about-us", 1)])
async def test_only_the_checkouts_texts_can_be_asked_for_anew(
    visitor: Visitor, site: Upstreams, slug: str, calls: int
) -> None:
    site.answers[f"/content-page/{slug}"] = sample(schemas.RetrieveContentPageResponse)
    for _ in range(2):
        assert (await visitor.get(f"/api/content-pages/{slug}?fresh=1")).status_code == 200
    assert len(site.calls_to(f"/content-page/{slug}")) == calls


async def test_the_list_of_texts_passes_on_what_it_knows(visitor: Visitor, site: Upstreams) -> None:
    site.answers["/content-page"] = page_of()
    assert (await visitor.get("/api/content-pages?ordering=-createdAt&page=2")).status_code == 200
    (call,) = site.calls_to("/content-page")
    assert (call.query["ordering"], call.query["page"], call.query["languageCode"]) == ("-createdAt", "2", "el")
    assert (await visitor.get("/api/content-pages?ordering=nothing")).status_code == 400
    await visitor.get("/api/content-pages?ordering=-createdAt&page=3")
    assert len(site.calls) == 2


# --- countries ---


async def test_countries_come_whole(visitor: Visitor, site: Upstreams) -> None:
    country = sample(schemas.Country, alpha3="GRC")
    site.answers["/country"] = page_of(country)
    assert (await visitor.get("/api/countries?shippable=true")).json()["results"] == [country]
    assert (site.calls[-1].query["shippable"], site.calls[-1].query["pageSize"]) == ("true", "100")
    site.answers["/country"] = [country, country]
    whole = await visitor.get("/api/countries?pagination=false")
    assert whole.json() == {"count": 2, "results": [country, country]}
    assert set_cookies(whole) == []


async def test_countries_that_are_none_are_our_failure(visitor: Visitor, site: Upstreams, lines: list[Json]) -> None:
    site.answers["/country"] = [{"alpha2": 1}]
    assert (await visitor.get("/api/countries?pagination=false")).status_code == 422
    assert "validation:response" in [line.get("action") for line in lines if line["level"] == "error"]
