"""Signing in to the page builder: a single-use ticket for a sealed cookie, and the way back out."""

import re
from datetime import UTC, datetime, timedelta

import httpx
import pytest

from app.core.sealed_cookie import seal
from app.shared.constants.builder_session import BUILDER_SESSION_COOKIE
from tests.commerce.shop import Shop, set_cookies
from tests.content.conftest import STAFF, STAFF_TOKEN, staff_session

ROUTE = "/api/builder/session"
NOT_KEPT = "private, no-store"


def in_seconds(seconds: int) -> str:
    return (datetime.now(UTC) + timedelta(seconds=seconds)).isoformat()


def staff_cookie(response: httpx.Response) -> str | None:
    return next((line for line in set_cookies(response) if line.startswith(f"{BUILDER_SESSION_COOKIE}=")), None)


def is_expired(response: httpx.Response) -> bool:
    return "Max-Age=0" in (staff_cookie(response) or "")


async def sign_in(shop: Shop, **options: object) -> httpx.Response:
    return await shop.post(ROUTE, {"ticket": "one-time-ticket"}, **options)


# --- in ---


async def test_exchanges_the_ticket_with_the_stores_backend(shop: Shop) -> None:
    session = staff_session()
    shop.django.reply(session)

    response = await sign_in(shop, headers={"x-forwarded-host": "evil.example"})

    sent = shop.django.last
    assert (sent.method, sent.path, sent.body) == ("POST", "/builder/staff-session", {"ticket": "one-time-ticket"})
    assert sent.headers["x-forwarded-host"] == "shop.test"
    assert response.status_code == 200
    assert response.json() == {"staff": STAFF, "expiresAt": session["expiresAt"]}
    assert STAFF_TOKEN not in response.text
    assert response.headers["cache-control"] == NOT_KEPT


async def test_the_cookie_is_the_builders_own_and_lives_as_long_as_the_token(shop: Shop) -> None:
    shop.django.reply(staff_session(expiresAt=in_seconds(1800)))

    response = await sign_in(shop)

    cookie = staff_cookie(response)
    assert cookie is not None
    assert BUILDER_SESSION_COOKIE.startswith("__Host-")
    assert {"Path=/", "HttpOnly", "Secure", "SameSite=Strict"} <= set(cookie.split("; "))
    assert "Domain=" not in cookie
    assert STAFF_TOKEN not in cookie
    expires = re.search(r"(?i)expires=([^;]+)", cookie)
    assert expires is not None
    left = datetime.strptime(expires[1], "%a, %d %b %Y %H:%M:%S GMT").replace(tzinfo=UTC) - datetime.now(UTC)
    assert timedelta(seconds=1790) < left <= timedelta(seconds=1800)
    # The customer's session is another cookie, and stays as it is.
    assert not any(line.startswith("nuxt-auth-session=") for line in set_cookies(response))


async def test_hands_on_the_refusal_of_a_ticket(shop: Shop) -> None:
    shop.django.reply({"code": "invalid_ticket"}, 400)

    response = await sign_in(shop)

    assert (response.status_code, response.json()) == (400, {"code": "invalid_ticket"})
    assert staff_cookie(response) is None


@pytest.mark.parametrize("body", [{}, {"ticket": ""}, {"ticket": 5}, {"ticket": "x" * 513}, "ticket"])
async def test_refuses_what_is_no_ticket_before_it_asks_django(shop: Shop, body: object) -> None:
    assert (await shop.post(ROUTE, body)).status_code == 400
    assert shop.django.requests == []


async def test_seals_no_answer_that_is_not_a_live_session(shop: Shop) -> None:
    shop.django.reply({"token": "x", "staff": STAFF})
    unread = await sign_in(shop)
    assert (unread.status_code, staff_cookie(unread)) == (422, None)

    shop.django.reply(staff_session(expiresAt=in_seconds(-5)))
    expired = await sign_in(shop)
    assert (expired.status_code, staff_cookie(expired)) == (502, None)


# --- who is signed in ---


async def test_says_who_is_signed_in_and_never_the_token(shop: Shop) -> None:
    session = staff_session()
    shop.django.reply(session)
    cookie = staff_cookie(await sign_in(shop))
    assert cookie is not None
    shop.keep(BUILDER_SESSION_COOKIE, cookie.partition("=")[2].partition(";")[0])

    response = await shop.get(ROUTE)

    assert response.status_code == 200
    assert response.json() == {"session": {"staff": STAFF, "expiresAt": session["expiresAt"]}}
    assert STAFF_TOKEN not in response.text
    assert response.headers["cache-control"] == NOT_KEPT


async def test_answers_no_session_to_a_visitor_or_a_customer(shop: Shop) -> None:
    for sign_customer_in in (False, True):
        if sign_customer_in:
            shop.sign_in()
        response = await shop.get(ROUTE)
        assert (response.status_code, response.json()) == (200, {"session": None})
        assert response.headers["cache-control"] == NOT_KEPT
        assert staff_cookie(response) is None


@pytest.mark.parametrize("content", ["garbage", "expired", "of another purpose"])
async def test_expires_a_cookie_that_holds_no_live_session(shop: Shop, content: str) -> None:
    sealed = {
        "garbage": "garbage",
        "expired": seal(staff_session(expiresAt=in_seconds(-60)), "builder-session"),
        "of another purpose": seal(staff_session(), "user-session"),
    }
    shop.keep(BUILDER_SESSION_COOKIE, sealed[content])

    response = await shop.get(ROUTE)

    assert (response.status_code, response.json()) == (200, {"session": None})
    assert is_expired(response)


# --- out ---


async def test_revokes_the_token_and_expires_the_cookie(staff: Shop) -> None:
    staff.django.reply(None)

    response = await staff.delete(ROUTE)

    assert (response.status_code, response.content) == (204, b"")
    sent = staff.django.last
    assert (sent.method, sent.path) == ("DELETE", "/builder/staff-session")
    assert sent.headers["authorization"] == f"StaffBearer {STAFF_TOKEN}"
    assert is_expired(response)
    assert response.headers["cache-control"] == NOT_KEPT


@pytest.mark.parametrize("status", [401, 404])
async def test_takes_a_token_that_is_gone_for_revoked(staff: Shop, status: int) -> None:
    staff.django.reply({}, status)

    response = await staff.delete(ROUTE)

    assert response.status_code == 204
    assert is_expired(response)


async def test_expires_the_cookie_even_where_the_token_may_live_on(staff: Shop) -> None:
    staff.django.reply({}, 502)

    response = await staff.delete(ROUTE)

    assert response.status_code == 502
    assert is_expired(response)


async def test_has_nothing_to_revoke_for_a_visitor(shop: Shop) -> None:
    assert (await shop.delete(ROUTE)).status_code == 204
    assert shop.django.requests == []
