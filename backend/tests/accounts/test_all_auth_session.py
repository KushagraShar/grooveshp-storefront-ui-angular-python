"""The visitor's session and allauth's public configuration: what each keeps, and what it clears on which status."""

from typing import Any

import httpx
import pytest

from tests.accounts.conftest import Browser, FakeDjango, refusal, url_of
from tests.accounts.fixtures import (
    LOGGED_OUT,
    SESSION_GONE,
    Json,
    make_all_auth_config,
    make_session_response,
    make_user_details,
)

SESSION = "/api/_allauth/app/v1/auth/session"
SESSION_URL = "http://backend.test/_allauth/app/v1/auth/session"
CONFIG = "/api/_allauth/app/v1/config"
CONFIG_URL = "http://backend.test/_allauth/app/v1/config"
CART_ID = "6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f"


def django_answers(django: FakeDjango, session: Json) -> None:
    """The allauth session endpoint, and the account the refresh then reads."""
    django.reply(lambda request: session if url_of(request) == SESSION_URL else make_user_details(5))


def authenticated(**meta: Any) -> Json:
    answer = make_session_response({"id": 5})
    return {**answer, "meta": {**answer["meta"], **meta}}


# --- read ---


async def test_asks_allauth_with_the_tokens_the_session_holds(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django_answers(django, authenticated())

    response = await browser.get(SESSION, headers={"x-forwarded-host": "evil.example"})

    assert response.status_code == 200
    assert response.json()["meta"] == {"is_authenticated": True}
    sent = django.requests[0]
    assert (sent.method, url_of(sent)) == ("GET", SESSION_URL)
    assert sent.headers["x-session-token"] == "sess-1"
    assert sent.headers["authorization"] == "Bearer knox-1"
    # The store is the request's own, never the one a client names.
    assert sent.headers["x-forwarded-host"] == "shop.test"


async def test_keeps_the_tokens_allauth_rotates_and_the_account(django: FakeDjango, browser: Browser) -> None:
    await browser.hold({"secure": {"sessionToken": "sess-old", "accessToken": "knox-old"}})
    django_answers(django, authenticated(session_token="sess-new"))

    await browser.get(SESSION)

    session = await browser.session()
    assert session["secure"] == {"sessionToken": "sess-new", "accessToken": "knox-old"}
    assert session["user"]["id"] == 5


async def test_clears_the_session_allauth_calls_signed_out(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django_answers(django, authenticated(is_authenticated=False))

    response = await browser.get(SESSION)

    assert response.status_code == 200
    assert await browser.session() == {}


async def test_clears_a_session_allauth_expired_and_answers_410(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(refusal(410, SESSION_GONE))

    response = await browser.get(SESSION)

    assert response.status_code == 410
    assert await browser.session() == {}


async def test_keeps_the_session_on_a_401_that_names_no_token(django: FakeDjango, browser: Browser) -> None:
    """allauth names a session token only when it changed: an absent one means "keep using yours"."""
    await browser.sign_in()
    before = await browser.session()
    django.reply(refusal(401, LOGGED_OUT))

    response = await browser.get(SESSION)

    assert response.status_code == 401
    assert await browser.session() == before


async def test_creates_no_session_for_a_visitor_without_one(django: FakeDjango, browser: Browser) -> None:
    django.reply(refusal(401, LOGGED_OUT))

    response = await browser.get(SESSION)

    assert response.status_code == 401
    assert response.headers.get_list("set-cookie") == []


# --- end ---


async def test_signs_out_at_allauth_with_the_stored_tokens(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(refusal(401, LOGGED_OUT))

    response = await browser.ask("DELETE", SESSION)

    assert response.status_code == 401
    assert (django.last.method, url_of(django.last)) == ("DELETE", SESSION_URL)
    assert django.last.headers["x-session-token"] == "sess-1"
    assert django.last.headers["authorization"] == "Bearer knox-1"


@pytest.mark.parametrize(
    ("answer", "status"),
    [
        pytest.param(refusal(401, LOGGED_OUT), 401, id="answers 401, as it does once the session is gone"),
        pytest.param(httpx.ConnectError("refused"), 500, id="is unreachable"),
        pytest.param(
            refusal(401, {**LOGGED_OUT, "meta": {"is_authenticated": False, "session_token": "sess-2"}}),
            401,
            id="begins an anonymous session",
        ),
    ],
)
async def test_clears_the_session_and_the_cart_however_allauth_answers(
    django: FakeDjango, browser: Browser, answer: Any, status: int
) -> None:
    await browser.sign_in()
    browser.keep("cart-id", CART_ID)
    django.reply(answer)

    response = await browser.ask("DELETE", SESSION)

    assert response.status_code == status
    assert await browser.session() == {}
    assert browser.cookie("cart-id") is None


async def test_a_sign_out_leaves_a_sign_in_that_took_its_place_alone(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    browser.keep("cart-id", CART_ID)

    async def sign_in_meanwhile(_request: httpx.Request) -> httpx.Response:
        answer = make_session_response({"id": 8})
        django.reply_once({**answer, "meta": {**answer["meta"], "session_token": "s-8", "access_token": "k-8"}})
        django.reply_once(make_user_details(8))
        signed_in = await browser.post(
            "/api/_allauth/app/v1/auth/login", {"email": "eva@example.com", "password": "correct-horse-battery"}
        )
        assert signed_in.status_code == 200
        return refusal(401, LOGGED_OUT)

    django.reply_once(sign_in_meanwhile)

    response = await browser.ask("DELETE", SESSION)

    assert response.status_code == 401
    assert response.headers.get_list("set-cookie") == []
    assert (await browser.session())["user"]["id"] == 8
    assert browser.cookie("cart-id") == CART_ID


# --- the public configuration ---


async def test_reads_the_config_with_the_visitors_session(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(make_all_auth_config())

    response = await browser.get(CONFIG)

    assert response.status_code == 200
    assert response.json() == make_all_auth_config()
    assert url_of(django.last) == CONFIG_URL
    assert django.last.headers["x-session-token"] == "sess-1"


async def test_reads_the_config_of_a_visitor_without_a_session_and_creates_none(
    django: FakeDjango, browser: Browser
) -> None:
    django.reply(make_all_auth_config())

    response = await browser.get(CONFIG)

    assert response.status_code == 200
    assert "x-session-token" not in django.last.headers
    assert response.headers.get_list("set-cookie") == []


async def test_drops_an_expired_session_and_reads_the_config_as_nobody(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply_once(refusal(410, SESSION_GONE))
    django.reply_once(make_all_auth_config())

    response = await browser.get(CONFIG)

    assert response.status_code == 200
    assert response.json() == make_all_auth_config()
    assert await browser.session() == {}
    first, retry = django.requests
    assert first.headers["x-session-token"] == "sess-1"
    assert url_of(retry) == CONFIG_URL
    assert "x-session-token" not in retry.headers


async def test_answers_a_failed_retry_as_any_failure_without_tokens(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply_once(refusal(410, SESSION_GONE))
    django.reply_once(refusal(403, {"status": 403, "meta": {"session_token": "leaked-session"}}))

    response = await browser.get(CONFIG)

    assert response.status_code == 403
    assert "leaked-session" not in response.text


async def test_fails_with_djangos_status_for_any_other_error(django: FakeDjango, browser: Browser) -> None:
    django.reply(refusal(500, {"detail": "boom"}))

    response = await browser.get(CONFIG)

    assert response.status_code == 500
    assert "boom" not in response.text
