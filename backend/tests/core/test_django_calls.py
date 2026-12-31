"""Every call to Django: whose it says it is, how long it may take, and how its failures are answered."""

import asyncio
import time
from collections.abc import Callable
from typing import Any

import httpx
import pytest
import respx

from app.core import backend_fetch as fetch_module
from app.core import render_budget as budget_module
from app.core.backend_fetch import backend_fetch, backend_fetch_for, is_internal_backend_url, with_query
from app.core.context import RequestContext
from app.core.django_limits import CACHED_ANSWER_MS, READ_LIMIT_MS, RENDER_BUDGET_MS
from app.core.exceptions import FetchError, HttpError
from app.core.http_clients import http_clients
from app.core.render_budget import render_budget, within_render_budget
from app.main import app
from app.settings import get_settings
from tests.commerce.samples import Json, page_of
from tests.commerce.shop import API, Sent
from tests.core.site import HOST, SSR_SECRET, Upstreams, Visitor


def request(url: str = "/", method: str = "GET", **headers: str) -> RequestContext:
    """A request that has reached a route."""

    async def receive() -> Json:
        return {"type": "http.request", "body": b"", "more_body": False}

    path, _, query = url.partition("?")
    sent = {"host": HOST, **{name.replace("_", "-"): value for name, value in headers.items()}}
    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "query_string": query.encode(),
        "headers": [(name.encode(), value.encode()) for name, value in sent.items()],
        "client": ("10.1.2.3", 40000),
    }
    return RequestContext(scope, receive)


# --- whose call it is ---


async def test_names_the_store_the_language_and_the_visitor(site: Upstreams) -> None:
    site.answers["/x"] = {"ok": True}
    ctx = request(
        host="Shop.Test:3000",
        x_forwarded_host="evil.test",
        x_forwarded_for="1.2.3.4, 5.6.7.8",
        user_agent="Firefox",
        x_origin_verify="from-the-edge",
        cf_ray="ray-1",
    )
    ctx.locale = "en"
    assert await backend_fetch(ctx)(f"{API}/x") == {"ok": True}
    sent = site.calls[0].headers
    assert {name: sent[name] for name in sent if name.startswith(("x-", "user-agent"))} == {
        "x-forwarded-proto": "https",
        "x-forwarded-host": HOST,
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-language": "en",
        "x-real-ip": "1.2.3.4",
        "x-origin-verify": "from-the-edge",
        "x-correlation-id": "ray-1",
        "x-internal-token": "shared-secret",
        "user-agent": "Firefox",
    }


async def test_a_header_of_the_calls_own_wins_but_for_the_proof(site: Upstreams) -> None:
    site.answers["/x"] = {}
    own = {"X-Language": "de", "x-internal-token": "forged"}
    await backend_fetch(request(x_correlation_id="theirs"))(f"{API}/x", headers=own)
    sent = site.calls[0].headers
    assert (sent["x-language"], sent["x-correlation-id"]) == ("de", "theirs")
    assert sent.get_list("x-internal-token") == ["shared-secret"]


async def test_a_call_without_a_request_names_nobody(site: Upstreams) -> None:
    site.answers["/x"] = {}
    await backend_fetch_for("other.test")(f"{API}/x")
    sent = site.calls[0].headers
    assert sent["x-forwarded-host"] == "other.test"
    assert not {"x-language", "x-real-ip", "x-correlation-id"} & set(sent)


async def test_a_server_without_the_secret_proves_nothing(site: Upstreams, monkeypatch: pytest.MonkeyPatch) -> None:
    site.answers["/x"] = {}
    monkeypatch.setenv("CACHE_PURGE_TOKEN", "")
    get_settings.cache_clear()
    await backend_fetch_for(HOST)(f"{API}/x")
    assert "x-internal-token" not in site.calls[0].headers


@pytest.mark.parametrize(
    ("url", "internal"),
    [
        (f"{API}/x", True),
        ("http://backend.test:80/other", True),
        ("http://BACKEND.test/x", True),
        ("https://backend.test/x", False),
        ("http://backend.test:8000/x", False),
        ("http://backend.test@evil.example/x", False),
        ("http://backend.test.evil.example/x", False),
        ("/api/x", False),
        ("ftp://backend.test/x", False),
    ],
)
def test_knows_django_by_its_origin(url: str, internal: bool) -> None:
    assert is_internal_backend_url(url) is internal


@pytest.mark.parametrize(
    ("query", "address"),
    [
        ({"a": 1, "b": None, "c": [1, 2], "d": True, "e": "x y&z"}, "/x?a=1&c=1&c=2&d=true&e=x%20y%26z"),
        ({}, "/x"),
        (None, "/x"),
    ],
)
def test_writes_a_query(query: Json | None, address: str) -> None:
    assert with_query("/x", query) == address


# --- how long it may take ---


class Slow:
    """A Django that takes its time, with every limit a hundred times shorter."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self._monkeypatch = monkeypatch
        self.sent = 0

    def answers(self, answer: Callable[[], Any]) -> None:
        async def send(_client: httpx.AsyncClient, sent: httpx.Request) -> httpx.Response:
            self.sent += 1
            response = await answer()
            response.request = sent
            return response

        self._monkeypatch.setattr(httpx.AsyncClient, "send", send)


@pytest.fixture
def slow(site: Upstreams, monkeypatch: pytest.MonkeyPatch) -> Slow:
    monkeypatch.setattr(fetch_module, "READ_LIMIT_MS", 40)
    monkeypatch.setattr(fetch_module, "WRITE_LIMIT_MS", 60)
    return Slow(monkeypatch)


async def _never() -> httpx.Response:
    await asyncio.sleep(30)
    raise AssertionError


@pytest.mark.parametrize("method", ["GET", "POST"])
async def test_a_call_whose_time_is_up_is_a_504_asked_once(slow: Slow, lines: list[Json], method: str) -> None:
    slow.answers(_never)
    with pytest.raises(FetchError) as failure:
        await backend_fetch_for(HOST)(f"{API}/order/7?uuid=secret", method=method)
    assert (failure.value.status, failure.value.status_text, slow.sent) == (504, "Gateway Timeout", 1)
    (line,) = lines
    assert (line["action"], line["method"], line["path"]) == ("django:timeout", method, "/api/v1/order/7")
    assert line["store"] == HOST
    assert "secret" not in str(line)


@pytest.mark.parametrize("failure", [httpx.ConnectError("refused"), 500, 503, 429])
async def test_a_read_that_fails_is_asked_once_more_and_a_write_never(slow: Slow, failure: Exception | int) -> None:
    async def fails_first() -> httpx.Response:
        if slow.sent == 1:
            if isinstance(failure, Exception):
                raise failure
            return httpx.Response(failure)
        return httpx.Response(200, json={"ok": True})

    slow.answers(fails_first)
    assert await backend_fetch_for(HOST)(f"{API}/x") == {"ok": True}
    slow.sent = 0
    with pytest.raises(FetchError):
        await backend_fetch_for(HOST)(f"{API}/x", method="POST", body={})
    assert slow.sent == 1


@pytest.mark.parametrize("status", [400, 401, 404, 504])
async def test_an_answer_is_taken_at_its_word(slow: Slow, status: int) -> None:
    async def refuses() -> httpx.Response:
        return httpx.Response(status, json={"detail": "no"})

    slow.answers(refuses)
    with pytest.raises(FetchError) as failure:
        await backend_fetch_for(HOST)(f"{API}/x")
    assert (failure.value.status, failure.value.data, slow.sent) == (status, {"detail": "no"}, 1)


async def test_both_tries_share_one_time(slow: Slow) -> None:
    async def drops_late() -> httpx.Response:
        await asyncio.sleep(0.03)
        raise httpx.ReadError("dropped")

    slow.answers(drops_late)
    started = time.monotonic()
    with pytest.raises(FetchError) as failure:
        await backend_fetch_for(HOST)(f"{API}/x")
    assert failure.value.status == 504
    assert time.monotonic() - started < 0.06


async def test_a_redirect_of_djangos_is_not_followed(site: Upstreams) -> None:
    site.answers["/x"] = httpx.Response(302, headers={"location": "https://evil.example/"})
    with pytest.raises(FetchError, match="unexpected redirect"):
        await backend_fetch_for(HOST)(f"{API}/x")


# --- the time of a page ---


async def test_a_page_whose_time_is_up_asks_django_nothing(site: Upstreams) -> None:
    with render_budget(arrived_at=0), pytest.raises(FetchError) as failure:
        await backend_fetch_for(HOST)(f"{API}/x")
    assert (failure.value.status, failure.value.status_text) == (504, "The page ran out of time")
    assert site.calls == []


async def test_a_page_stops_waiting_and_the_read_goes_on(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(budget_module, "CACHED_ANSWER_MS", 10)
    done = asyncio.Event()

    async def slow_read() -> str:
        await asyncio.sleep(0.05)
        done.set()
        return "late"

    async def of_a_page_with(left_ms: float) -> str:
        with render_budget(time.time() * 1000 - RENDER_BUDGET_MS + left_ms):
            return await within_render_budget(slow_read())

    with pytest.raises(HttpError) as failure:
        await of_a_page_with(20)
    assert (failure.value.status, failure.value.status_text) == (504, "The page ran out of time")
    await asyncio.wait_for(done.wait(), 1)
    assert await of_a_page_with(5000) == "late"
    # Outside a page nothing is cut off.
    assert await within_render_budget(slow_read()) == "late"


async def test_a_late_page_still_gets_what_the_cache_has(visitor: Visitor, site: Upstreams) -> None:
    site.answers["/country"] = page_of()
    await visitor.get("/api/countries")
    page_read = {"x-ssr-secret": SSR_SECRET, "x-forwarded-host": HOST, "x-ssr-arrived-at": "1000"}
    kept = await visitor.get("/api/countries", headers=page_read)
    assert kept.status_code == 200
    fresh = await visitor.get("/api/countries?page=2", headers=page_read)
    assert fresh.status_code == 504
    # Only the Angular server may say when a page was asked for.
    forged = await visitor.get("/api/countries?page=3", headers={**page_read, "x-ssr-secret": "guess"})
    assert forged.status_code == 200
    assert CACHED_ANSWER_MS < READ_LIMIT_MS < RENDER_BUDGET_MS


# --- how a failure is answered ---


@pytest.fixture
def countries(site: Upstreams) -> Callable[[Any], None]:
    """What Django answers a route that only passes it on."""

    def answer(reply: Any) -> None:
        site.answers["/country"] = reply

    return answer


async def test_djangos_refusal_goes_through_word_for_word(
    visitor: Visitor, countries: Callable[[Any], None], lines: list[Json]
) -> None:
    countries(httpx.Response(409, json={"detail": "Closed.", "code": "closed"}))
    response = await visitor.get("/api/countries")
    assert (response.status_code, response.json()) == (409, {"detail": "Closed.", "code": "closed"})
    assert response.headers["cache-control"] == "private, no-store"
    assert "error" not in {line["level"] for line in lines}


async def test_what_a_fault_of_djangos_says_stays_here(
    visitor: Visitor, countries: Callable[[Any], None], lines: list[Json]
) -> None:
    countries(httpx.Response(502, json={"detail": "psycopg: secret"}))
    response = await visitor.get("/api/countries")
    assert (response.status_code, "psycopg" in response.text) == (502, False)
    assert response.json()["error"] is True
    assert "error" in {line["level"] for line in lines}


async def test_a_django_that_is_not_there_is_a_500(visitor: Visitor, countries: Callable[[Any], None]) -> None:
    def refuse(_: Sent) -> httpx.Response:
        raise httpx.ConnectError("refused by 10.0.0.9")

    countries(refuse)
    response = await visitor.get("/api/countries")
    assert response.status_code == 500


async def test_a_request_its_client_closed_is_no_fault(visitor: Visitor, lines: list[Json]) -> None:
    sent: list[Json] = []

    async def receive() -> Json:
        return {"type": "http.disconnect"}

    async def send(message: Any) -> None:
        sent.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/analytics/cookie-consent",
        "raw_path": b"/api/analytics/cookie-consent",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"host", HOST.encode()), (b"content-type", b"application/json"), (b"content-length", b"10")],
        "client": ("10.1.2.3", 1),
        "server": ("127.0.0.1", 3000),
    }
    await app(scope, receive, send)
    assert sent[0]["status"] == 499
    assert "error" not in {line["level"] for line in lines}
    assert "request:aborted" in [line.get("action") for line in lines]


# --- cookies of the services ---


@pytest.mark.parametrize("pool", ["page_reads", "django", "uploads", "ssr", "others"])
async def test_no_connection_pool_keeps_a_cookie_for_the_next_visitor(pool: str) -> None:
    """Every visitor's calls share the pools: a kept `sessionid` would sign the next one in as the last."""
    with respx.mock as router:
        route = router.get("http://service.test/a").respond(headers={"set-cookie": "sessionid=of-one-visitor; Path=/"})
        client = getattr(http_clients(), pool)
        await client.get("http://service.test/a")
        await client.get("http://service.test/a")
        await client.get("http://service.test/a", headers={"cookie": "sessionid=of-another"})
    sent = [call.request.headers.get("cookie") for call in route.calls]
    assert sent == [None, None, "sessionid=of-another"]


async def test_a_cookie_django_sets_for_one_visitor_reaches_no_other(visitor: Visitor, site: Upstreams) -> None:
    site.answers["/country"] = httpx.Response(
        200, json={"count": 0, "results": []}, headers={"set-cookie": "sessionid=of-one-visitor; Path=/"}
    )
    for page in ("1", "2"):
        await visitor.get(f"/api/countries?page={page}")
    assert len(site.calls_to("/country")) == 2
    assert [call.headers.get("cookie") for call in site.calls_to("/country")] == [None, None]
