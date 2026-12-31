"""The browser's own log lines: what reaches the log of them, and what a customer typed never does."""

import time
from typing import Any

import httpx
import pytest

from app.core.client_event_level import is_connection_failure, warn_on_connection_failure
from app.core.client_event_redaction import (
    REDACTED_BODY,
    redact_body,
    redact_client_event_error,
    redact_client_inp_report,
)
from app.core.client_facts import client_facts
from app.settings import get_settings
from tests.commerce.samples import Json
from tests.core.site import HOST, OTHER_HOST, Upstreams, Visitor

INGEST = "/api/_evlog/ingest"
CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141.0.7390.55 Safari/537.36"
SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Version/18.6 Mobile/15E148 Safari/604.1"

# --- a failed call's body: names and codes stay, everything else goes ---


def test_a_field_keeps_its_name_and_loses_what_was_typed() -> None:
    said = {"email": ["x@y.z is taken"], "phone": ["+30 6912345678 is not valid"]}
    assert redact_body(said) == {"email": [REDACTED_BODY], "phone": [REDACTED_BODY]}


def test_codes_field_names_and_the_status_stay() -> None:
    body = {
        "status": 400,
        "detail": "Your address 5 Main St is not served.",
        "code": "not_served",
        "errors": [{"code": "email_taken", "message": "x@y.z is taken", "param": "email"}],
        "statusText": "Bad Request",
    }
    assert redact_body(body) == {
        "status": 400,
        "detail": REDACTED_BODY,
        "code": "not_served",
        "errors": [{"code": "email_taken", "message": REDACTED_BODY, "param": "email"}],
        "statusText": "Bad Request",
    }


@pytest.mark.parametrize("value", ["x@y.z", "+30 6912345678", "15124", "Maria", 6912345678, 3.14, -1, True, None])
def test_a_value_goes_wherever_no_code_belongs(value: object) -> None:
    assert redact_body({"street": value, "message": value}) == {"street": REDACTED_BODY, "message": REDACTED_BODY}


@pytest.mark.parametrize("value", ["x@y.z is taken", "+30 6912345678", "15124", 15124, 3.14, True, None, 99, 600])
def test_what_is_no_code_goes_where_one_belongs(value: object) -> None:
    redacted = redact_body(dict.fromkeys(("code", "reason", "type", "param", "status", "statusCode"), value))
    assert set(redacted.values()) == {REDACTED_BODY}


def test_a_key_that_is_data_goes_with_its_value() -> None:
    assert redact_body({"x@y.z": ["a"], "ok_field": ["m"], "a" * 65: ["m"]}) == {"ok_field": [REDACTED_BODY]}


def test_a_body_nested_too_deep_is_replaced() -> None:
    body: Json = {"leaf": "x@y.z"}
    for _ in range(10):
        body = {"next": body}
    assert "x@y.z" not in str(redact_body(body))


def test_an_errors_data_is_redacted_and_its_causes_too() -> None:
    failed = {"name": "AppError", "message": "400", "stack": "…", "status": 400, "data": {"email": ["x@y.z is taken"]}}
    event: Json = {"requestId": "r", "error": {**failed, "cause": dict(failed)}}
    redact_client_event_error(event)
    assert "x@y.z" not in str(event)
    assert event["error"]["data"] == event["error"]["cause"]["data"] == {"email": [REDACTED_BODY]}
    assert (event["requestId"], event["error"]["status"]) == ("r", 400)


@pytest.mark.parametrize("error", ["Unknown user x@y.z", "<html>x@y.z</html>", 6912345678, True, None, ["x@y.z"]])
def test_an_error_that_is_a_bare_body_is_replaced(error: object) -> None:
    event: Json = {"error": error}
    redact_client_event_error(event)
    assert event["error"] == REDACTED_BODY


def test_an_event_without_a_body_is_left_alone() -> None:
    for event in ({"message": "ok"}, {"error": {"name": "TypeError", "message": "cart is undefined"}}):
        same = dict(event)
        redact_client_event_error(event)
        assert event == same


# --- the report of the slowest interaction ---


def inp(**changes: Any) -> Json:
    report = {
        "value": 413,
        "rating": "poor",
        "route": "products-id-slug___el",
        "interactionType": "pointer",
        "target": "div.justify-between>button.rounded-md.lg:hidden.[&>svg]:size-4",
        "loadState": "complete",
        "inputDelay": 10,
        "processingDuration": 517,
        "presentationDelay": 81,
        "longAnimationFrames": 2,
        "totalScriptDuration": 420,
        "longestScript": {
            "source": "/chunk-CeFNOCv3.js",
            "invoker": "BUTTON.onclick",
            "invokerType": "event-listener",
            "functionName": "onClick",
            "subpart": "processing-duration",
            "duration": 360,
            "forcedStyleAndLayout": 148,
        },
    }
    return {"action": "client:inp", "inp": {**report, **changes}}


def test_a_report_of_the_browser_stays_as_it_is() -> None:
    event = inp(email="x@y.z")
    redact_client_inp_report(event)
    assert event == inp()


def test_a_target_a_route_or_a_script_that_is_none_goes() -> None:
    """An address in place of a route's name can hold a secret: here the key of a password reset."""
    event = inp(
        target="Γιάννης Παπαδόπουλος 6912345678",
        route="/account/password/reset/key/3k-a1",
        longestScript={**inp()["inp"]["longestScript"], "source": "https://www.googletagmanager.com/gtag/js?id=G-1"},
    )
    redact_client_inp_report(event)
    assert not {"target", "route", "longestScript"} & set(event["inp"])


@pytest.mark.parametrize("report", [inp(inputDelay="10 ms"), inp(rating="slow"), {**inp(), "inp": "slow for x@y.z"}])
def test_a_report_without_its_measurements_is_replaced(report: Json) -> None:
    redact_client_inp_report(report)
    assert report["inp"] == REDACTED_BODY


# --- the level ---


def no_response(message: str) -> Json:
    return {
        "name": "AppError",
        "message": f"<no response> {message}",
        "cause": {"name": "TypeError", "message": message},
    }


@pytest.mark.parametrize(
    "error",
    [
        no_response("Load failed"),
        no_response("Failed to fetch"),
        no_response("NetworkError when attempting to fetch resource."),
        {"name": "TypeError", "message": "Failed to fetch dynamically imported module: https://shop.test/chunk-a.js"},
        # What Angular reports of a request that got no answer.
        {"name": "HttpErrorResponse", "status": 0, "message": "Http failure response"},
    ],
)
def test_a_visitors_connection_that_fails_is_a_warning(error: Json) -> None:
    event: Json = {"level": "error", "error": error}
    warn_on_connection_failure(event)
    assert event["level"] == "warn"


@pytest.mark.parametrize(
    "error",
    [
        {**no_response("Failed to fetch"), "status": 500},
        {"name": "TypeError", "message": "cart: Failed to fetch the totals"},
        {"name": "TypeError", "message": "Cannot read properties of undefined (reading 'id')"},
        None,
    ],
)
def test_a_failure_of_ours_stays_an_error(error: Json | None) -> None:
    event: Json = {"level": "error", "error": error}
    warn_on_connection_failure(event)
    assert event["level"] == "error"


def test_a_chain_of_causes_that_loops_ends() -> None:
    looped: Json = {"name": "Error", "message": "outer"}
    looped["cause"] = looped
    assert not is_connection_failure(looped)


# --- the browser it came from ---


@pytest.mark.parametrize(
    ("user_agent", "facts"),
    [
        (CHROME, {"browser": "Chrome 141", "os": "Windows", "bot": False}),
        (SAFARI, {"browser": "Safari 18", "os": "iOS", "bot": False}),
        ("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", {"bot": True}),
    ],
)
def test_names_the_browser_coarsely(user_agent: str, facts: Json) -> None:
    assert client_facts(user_agent) == facts


async def test_a_requests_line_names_the_browser_and_never_its_user_agent(visitor: Visitor, lines: list[Json]) -> None:
    headers = {"user-agent": CHROME, "cf-ipcountry": "GR", "cf-device-type": "tablet", "x-grooveshop-cache-warm": "1"}
    await visitor.get("/cart", headers=headers)
    assert lines[-1]["client"] == {
        "browser": "Chrome 141",
        "os": "Windows",
        "bot": False,
        "country": "GR",
        "deviceClass": "desktop",
        "cacheWarm": True,
        "edgeDeviceClass": "tablet",
    }
    assert CHROME not in str(lines)
    # A call without one is the server's own: no device is better than a wrong one.
    await visitor.get("/cart")
    assert "client" not in lines[-1]


# --- the route ---


class Browser:
    """The app in a browser, writing its log."""

    def __init__(self, visitor: Visitor) -> None:
        self._visitor = visitor

    async def log(self, *, host: str = HOST, headers: Json | None = None, **event: Any) -> httpx.Response:
        sent = {"timestamp": "2026-01-01T00:00:00.000Z", "level": "error", **event}
        body = {name: value for name, value in sent.items() if value is not ...}
        return await self._visitor.post(
            INGEST, body, host=host, headers={"origin": f"https://{host}", **(headers or {})}
        )


@pytest.fixture
def browser(visitor: Visitor) -> Browser:
    return Browser(visitor)


def written(lines: list[Json]) -> list[Json]:
    return [line for line in lines if line.get("source") == "client"]


async def test_an_event_is_written_with_its_store_and_browser(browser: Browser, lines: list[Json]) -> None:
    response = await browser.log(
        action="cart:setup",
        error={"name": "AppError", "stack": "…", "status": 400, "data": {"email": ["x@y.z is taken"]}},
        service="forged",
        environment="forged",
        headers={"user-agent": CHROME, "cf-ipcountry": "GR"},
    )
    assert response.status_code == 204
    (line,) = written(lines)
    assert (line["tenantSchema"], line["tenantName"], line["level"]) == ("shop", HOST, "error")
    assert line["client"] == {"browser": "Chrome 141", "os": "Windows", "bot": False, "country": "GR"}
    assert line["timestamp"] == "2026-01-01T00:00:00.000Z"
    assert not {"service", "environment"} & set(line)
    assert "x@y.z" not in str(lines)


async def test_a_moment_may_come_as_milliseconds(browser: Browser, lines: list[Json]) -> None:
    await browser.log(timestamp=1767225600123)
    assert written(lines)[0]["timestamp"] == "2026-01-01T00:00:00.123Z"


@pytest.mark.parametrize(
    "headers", [{"origin": "https://elsewhere.test"}, {"origin": "", "referer": ""}, {"origin": "null"}]
)
async def test_another_sites_browser_writes_nothing(browser: Browser, lines: list[Json], headers: Json) -> None:
    assert (await browser.log(headers=headers)).status_code == 403
    assert written(lines) == []


@pytest.mark.parametrize(
    "event",
    [
        {"timestamp": ...},
        {"timestamp": "yesterday"},
        {"timestamp": "2026-13-41T00:00:00Z"},
        {"timestamp": 12},
        {"timestamp": True},
        {"level": ...},
        {"level": "shout"},
        {"level": 3},
    ],
)
async def test_what_is_no_event_is_refused(browser: Browser, lines: list[Json], event: Json) -> None:
    assert (await browser.log(**event)).status_code == 400
    assert written(lines) == []


async def test_a_body_that_is_too_large_or_no_json_is_refused(browser: Browser, visitor: Visitor) -> None:
    assert (await browser.log(message="x" * 33 * 1024)).status_code == 413
    origin = {"origin": f"https://{HOST}"}
    assert (await visitor.ask("POST", INGEST, content=b"{", headers=origin)).status_code == 400
    assert (await visitor.ask("POST", INGEST, content=b"[]", headers=origin)).status_code == 400


async def test_every_error_is_kept_one_info_in_ten_and_no_debug(
    browser: Browser, lines: list[Json], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("LOG_INFO_SAMPLE_RATE", "10")
    get_settings.cache_clear()
    for level, roll in (("info", 0.05), ("info", 0.5), ("debug", 0.0), ("error", 0.99)):
        monkeypatch.setattr("random.random", lambda roll=roll: roll)
        assert (await browser.log(level=level)).status_code == 204
    assert [line["level"] for line in written(lines)] == ["info", "error"]


async def test_a_visitor_writes_sixty_lines_a_minute(
    browser: Browser, site: Upstreams, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = time.time()
    monkeypatch.setattr("app.core.rate_limit.time.time", lambda: now)
    ours = {"cf-connecting-ip": "1.1.1.1"}
    statuses = [(await browser.log(headers=ours)).status_code for _ in range(61)]
    assert statuses == [204] * 60 + [429]
    # Another visitor and another store have budgets of their own.
    assert (await browser.log(headers={"cf-connecting-ip": "2.2.2.2"})).status_code == 204
    assert (await browser.log(headers=ours, host=OTHER_HOST)).status_code == 204
    now += 60
    assert (await browser.log(headers=ours)).status_code == 204
