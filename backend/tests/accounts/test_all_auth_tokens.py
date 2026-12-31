"""Django's tokens stay on this server: kept in the sealed session, absent from every answer the browser gets."""

from typing import Any

import httpx
import pytest

from app.core.all_auth_tokens import without_all_auth_tokens
from tests.accounts.conftest import Browser, FakeDjango, refusal
from tests.accounts.fixtures import Json, make_pending_flow, make_session_response, make_user_details

TOKENS = {"session_token": "sess-new", "access_token": "knox-new"}
CREDENTIALS = {"email": "maria@example.com", "password": "correct-horse-battery"}
LOGIN = "/api/_allauth/app/v1/auth/login"


def with_tokens(body: Json) -> Json:
    return {**body, "meta": {**body.get("meta", {}), **TOKENS}}


def test_drops_both_tokens_and_keeps_the_rest() -> None:
    answer = {"status": 200, "data": {"a": 1}, "meta": {"is_authenticated": True, **TOKENS}}

    assert without_all_auth_tokens(answer) == {"status": 200, "data": {"a": 1}, "meta": {"is_authenticated": True}}
    assert answer["meta"] == {"is_authenticated": True, **TOKENS}


def test_drops_them_from_the_meta_of_anything_the_answer_wraps() -> None:
    wrapped = {"session": with_tokens({"status": 200}), "list": [{"meta": TOKENS}]}

    assert without_all_auth_tokens(wrapped) == {"session": {"status": 200, "meta": {}}, "list": [{"meta": {}}]}


@pytest.mark.parametrize("body", [None, "text", {"status": 200}, {"meta": None}])
def test_leaves_a_body_without_tokens_as_it_is(body: Any) -> None:
    assert without_all_auth_tokens(body) == body


async def test_a_sign_in_keeps_its_tokens_and_answers_without_them(django: FakeDjango, browser: Browser) -> None:
    def answer(request: httpx.Request) -> Json:
        if "/_allauth/" in request.url.path:
            return with_tokens(make_session_response({"id": 5}))
        return make_user_details(5)

    django.reply(answer)

    response = await browser.post(LOGIN, CREDENTIALS)

    assert response.status_code == 200
    assert response.json()["meta"] == {"is_authenticated": True}
    session = await browser.session()
    assert session["secure"].pop("generation")
    assert session["secure"] == {"sessionToken": "sess-new", "accessToken": "knox-new"}
    assert session["user"]["email"] == "user5@example.com"


async def test_a_pending_step_keeps_its_tokens_and_is_forwarded_without_them(
    django: FakeDjango, browser: Browser
) -> None:
    django.reply(refusal(401, with_tokens(make_pending_flow("mfa_authenticate"))))

    response = await browser.post(LOGIN, CREDENTIALS)

    assert response.status_code == 401
    assert response.json() == {
        "statusCode": 401,
        "statusMessage": "Unauthorized",
        "data": make_pending_flow("mfa_authenticate"),
    }
    secure = (await browser.session())["secure"]
    assert (secure["sessionToken"], secure["accessToken"]) == ("sess-new", "knox-new")


async def test_a_refused_read_keeps_the_new_tokens_and_answers_without_them(
    django: FakeDjango, browser: Browser
) -> None:
    await browser.hold({"user": {"id": 5}, "secure": {"sessionToken": "sess-old"}})
    django.reply(refusal(401, with_tokens(make_pending_flow("mfa_authenticate"))))

    response = await browser.get("/api/_allauth/app/v1/auth/session")

    assert response.status_code == 401
    assert response.json()["data"]["meta"] == {"is_authenticated": False}
    assert not any(token in response.text for token in TOKENS.values())
    # A read moves nobody's session on, so no generation starts.
    assert (await browser.session())["secure"] == {"sessionToken": "sess-new", "accessToken": "knox-new"}


async def test_a_read_that_signs_nobody_in_answers_without_them(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(with_tokens({"status": 200, "data": []}))

    response = await browser.get("/api/_allauth/app/v1/auth/sessions")

    assert response.status_code == 200
    assert not any(token in response.text for token in TOKENS.values())


@pytest.mark.parametrize("path", ["login", "2fa/authenticate", "webauthn/login"])
async def test_a_malformed_body_is_refused_before_allauth_is_asked(
    django: FakeDjango, browser: Browser, path: str
) -> None:
    response = await browser.post(f"/api/_allauth/app/v1/auth/{path}", {"unexpected": True})

    assert response.status_code == 400
    assert response.json()["data"]["issues"]
    assert django.requests == []
