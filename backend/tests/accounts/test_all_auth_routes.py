"""What each allauth route sends, and what it hands the page of what allauth answers."""

from typing import Any

import httpx
import pytest

from app.shared.cookie_control import COOKIE_CONTROL
from tests.accounts.conftest import Browser, FakeDjango, body_of, refusal, url_of
from tests.accounts.fixtures import (
    EPOCH,
    LOGGED_OUT,
    Json,
    make_bad_response,
    make_pending_flow,
    make_session_response,
    make_user_details,
)

API = "/api/_allauth/app/v1"
UPSTREAM = "http://backend.test/_allauth/app/v1"

NEW_EMAIL = "new@example.com"
PASSWORD = "correct-horse-battery"
PROVIDER_TOKEN = {"provider": "google", "process": "login", "token": {"client_id": "c", "id_token": "t"}}


def forwarded(status: int, phrase: str, body: Json) -> Json:
    """The shape every forwarded allauth 4xx has, which the pages read `error.data.data` of."""
    return {"statusCode": status, "statusMessage": phrase, "data": body}


# --- authenticators ---


async def test_answers_the_authenticator_a_shopper_has(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    answer = {"status": 200, "data": {"type": "totp", "created_at": EPOCH, "last_used_at": None}}
    django.reply(answer)

    response = await browser.get(f"{API}/account/authenticators/totp/svg")

    assert response.status_code == 200
    assert response.json() == answer
    assert django.last.headers["x-session-token"] == "sess-1"


@pytest.mark.parametrize(
    ("path", "meta"),
    [
        ("totp", {"secret": "JBSWY3DPEHPK3PXP", "totp_url": "otpauth://totp/x"}),
        ("totp/svg", {"secret": "JBSWY3DPEHPK3PXP", "totp_url": "otpauth://totp/x", "totp_svg": "<svg/>"}),
    ],
)
async def test_answers_what_to_enrol_with_when_the_shopper_has_none(
    django: FakeDjango, browser: Browser, path: str, meta: Json
) -> None:
    await browser.sign_in()
    django.reply(refusal(404, {"status": 404, "meta": meta}))

    response = await browser.get(f"{API}/account/authenticators/{path}")

    assert response.status_code == 200
    assert response.json() == {"status": 404, "meta": meta}


@pytest.mark.parametrize(
    ("query", "sent"), [("?passwordless=true", {"passwordless": ""}), ("?passwordless=false", {}), ("", {})]
)
async def test_asks_for_a_passkey_only_when_one_is_wanted(
    django: FakeDjango, browser: Browser, query: str, sent: Json
) -> None:
    """allauth looks at whether the parameter is there at all, whatever its value."""
    await browser.sign_in()
    django.reply(refusal(401, LOGGED_OUT))

    await browser.get(f"{API}/account/authenticators/webauthn{query}")

    assert dict(django.last.url.params) == sent


async def test_refuses_a_passwordless_that_is_neither_true_nor_false(django: FakeDjango, browser: Browser) -> None:
    response = await browser.get(f"{API}/account/authenticators/webauthn?passwordless=yes")

    assert response.status_code == 400
    assert django.requests == []


# --- email addresses ---


async def test_a_new_primary_address_goes_on_with_the_new_access_token(django: FakeDjango, browser: Browser) -> None:
    """The account's email changes, so Django revokes its tokens and answers this session with a new one."""
    await browser.sign_in()
    addresses = [{"email": NEW_EMAIL, "primary": True, "verified": True}]
    django.reply({"status": 200, "data": addresses, "meta": {"access_token": "knox-new"}})

    response = await browser.ask("PATCH", f"{API}/account/email", {"email": NEW_EMAIL, "primary": True})

    assert response.status_code == 200
    assert response.json() == {"status": 200, "data": addresses, "meta": {}}
    session = await browser.session()
    assert session["secure"].pop("generation")
    assert session["secure"] == {"sessionToken": "sess-1", "accessToken": "knox-new"}
    assert session["user"] == {"id": 5}


@pytest.mark.parametrize("addresses", [[{"email": NEW_EMAIL, "verified": False, "primary": True}], []])
async def test_corrects_the_address_of_a_pending_sign_up(
    django: FakeDjango, browser: Browser, addresses: list[Json]
) -> None:
    """Such a visitor has the pending session's token only, and no account."""
    await browser.hold({"secure": {"sessionToken": "pending-1"}})
    django.reply({"status": 200, "data": addresses})

    response = await browser.post(f"{API}/account/email", {"email": NEW_EMAIL})

    assert response.status_code == 200
    assert response.json() == {"status": 200, "data": addresses}
    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/account/email")
    assert body_of(django.last) == {"email": NEW_EMAIL}
    assert django.last.headers["x-session-token"] == "pending-1"
    assert "authorization" not in django.last.headers


async def test_leaves_judging_an_address_to_allauth(django: FakeDjango, browser: Browser) -> None:
    refused = make_bad_response("invalid", "email", "Enter a valid email address.")
    django.reply(refusal(400, refused))

    response = await browser.post(f"{API}/account/email", {"email": "nope"})

    assert response.status_code == 400
    assert body_of(django.last) == {"email": "nope"}
    assert response.json() == forwarded(400, "Bad Request", refused)


# --- password ---


async def test_a_password_change_ends_in_the_401_of_the_signed_out_account(
    django: FakeDjango, browser: Browser
) -> None:
    await browser.sign_in()
    django.reply(refusal(401, LOGGED_OUT))
    change = {"current_password": "old-secret", "new_password": "new-secret-123"}

    response = await browser.post(f"{API}/account/password/change", change)

    assert response.status_code == 401
    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/account/password/change")
    assert body_of(django.last) == change
    assert django.last.headers["x-session-token"] == "sess-1"
    assert django.last.headers["authorization"] == "Bearer knox-1"


async def test_a_refused_password_change_brings_the_form_its_errors(django: FakeDjango, browser: Browser) -> None:
    refused = make_bad_response("enter_current_password", "current_password", "Please type your current password.")
    django.reply(refusal(400, refused))

    response = await browser.post(
        f"{API}/account/password/change", {"current_password": "wrong", "new_password": "new-secret-123"}
    )

    assert response.status_code == 400
    assert response.json() == forwarded(400, "Bad Request", refused)


async def test_the_key_of_a_password_reset_goes_on_in_its_header(django: FakeDjango, browser: Browser) -> None:
    django.reply({"status": 200, "data": {"user": {"id": 5, "display": "Maria", "has_usable_password": True}}})

    await browser.get(f"{API}/auth/password/reset", headers={"x-password-reset-key": "key-1"})

    assert django.last.headers["x-password-reset-key"] == "key-1"
    assert django.last.url.query == b""


# --- codes by email ---

RESENDS = ["auth/code/resend", "auth/email/verify/resend", "auth/reauthenticate/code/resend"]


@pytest.mark.parametrize("path", RESENDS)
async def test_resends_the_code_of_the_pending_flow_and_keeps_a_rotated_token(
    django: FakeDjango, browser: Browser, path: str
) -> None:
    await browser.hold({"secure": {"sessionToken": "sess-1"}})
    django.reply({"status": 200, "meta": {"session_token": "sess-2"}})

    response = await browser.post(f"{API}/{path}")

    assert response.status_code == 200
    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/{path}")
    assert django.last.headers["x-session-token"] == "sess-1"
    assert (await browser.session())["secure"]["sessionToken"] == "sess-2"


@pytest.mark.parametrize("path", [*RESENDS, "account/email", "auth/reauthenticate/code/confirm"])
@pytest.mark.parametrize(("status", "phrase"), [(409, "Conflict"), (429, "Too Many Requests")])
async def test_returns_a_conflict_or_a_cooldown_with_its_status(
    django: FakeDjango, browser: Browser, path: str, status: int, phrase: str
) -> None:
    body = {"account/email": {"email": NEW_EMAIL}, "auth/reauthenticate/code/confirm": {"code": "123456"}}.get(path)
    django.reply(refusal(status, {"status": status}))

    response = await browser.post(f"{API}/{path}", body)

    assert response.status_code == status
    assert response.json() == forwarded(status, phrase, {"status": status})


async def test_asks_for_a_reauthentication_code_to_an_address(django: FakeDjango, browser: Browser) -> None:
    await browser.hold({"secure": {"sessionToken": "sess-1"}})
    django.reply({"status": 200})

    response = await browser.post(f"{API}/auth/reauthenticate/code/request", {"email": "maria@example.com"})

    assert response.status_code == 200
    assert response.json() == {"status": 200}
    assert django.last.headers["x-session-token"] == "sess-1"
    assert body_of(django.last) == {"email": "maria@example.com"}


async def test_refuses_a_reauthentication_code_to_nobody(django: FakeDjango, browser: Browser) -> None:
    response = await browser.post(f"{API}/auth/reauthenticate/code/request", {})

    assert response.status_code == 400
    assert django.requests == []


async def test_a_right_code_reauthenticates_and_keeps_the_rotated_token(django: FakeDjango, browser: Browser) -> None:
    await browser.hold({"secure": {"sessionToken": "sess-1"}})
    answer = make_session_response(methods=[{"method": "code", "at": EPOCH, "email": "s@example.com"}])
    django.reply_once({**answer, "meta": {"is_authenticated": True, "session_token": "sess-2"}})
    django.reply_once(make_user_details(7))

    response = await browser.post(f"{API}/auth/reauthenticate/code/confirm", {"code": "123456"})

    assert response.status_code == 200
    assert url_of(django.requests[0]) == f"{UPSTREAM}/auth/reauthenticate/code/confirm"
    assert body_of(django.requests[0]) == {"code": "123456"}
    session = await browser.session()
    assert session["secure"]["sessionToken"] == "sess-2"
    assert session["user"]["id"] == 7


async def test_a_confirmed_new_address_keeps_the_shopper_signed_in(django: FakeDjango, browser: Browser) -> None:
    """Django revokes the account's tokens as it confirms the address: the account is read with the answer's one."""
    await browser.sign_in()
    confirmed = make_session_response({"id": 5, "email": NEW_EMAIL})

    def answer(request: httpx.Request) -> Json | httpx.Response:
        if request.url.path.endswith("/auth/email/verify"):
            return {**confirmed, "meta": {**confirmed["meta"], "access_token": "knox-new"}}
        if request.headers["authorization"] == "Bearer knox-new":
            return make_user_details(5, email=NEW_EMAIL)
        return refusal(401, {"detail": "Invalid token."})

    django.reply(answer)

    response = await browser.post(f"{API}/auth/email/verify", {"key": "482913"})

    assert response.status_code == 200
    session = await browser.session()
    assert (session["secure"]["sessionToken"], session["secure"]["accessToken"]) == ("sess-1", "knox-new")
    assert session["user"]["email"] == NEW_EMAIL


# --- what the requests that make an account say of the visitor ---

ACCOUNT_MAKERS = [("auth/email/verify", {"key": "482913"}), ("auth/provider/token", PROVIDER_TOKEN)]
SIGN_UPS = [
    ("auth/signup", {"email": NEW_EMAIL, "password": PASSWORD}),
    ("auth/provider/signup", {"email": NEW_EMAIL}),
    ("auth/webauthn/signup", {"email": NEW_EMAIL}),
]


def allow(browser: Browser, category: str) -> None:
    """The cookie banner's saved decision, and the pixel's cookies."""
    browser.keep(COOKIE_CONTROL.consent_cookie, COOKIE_CONTROL.all_ids)
    browser.keep(COOKIE_CONTROL.enabled_ids_cookie, f"n~{category}")
    browser.keep("_fbp", "fb.1.1700000000.123")
    browser.keep("_fbc", "fb.1.1700000001.abc")


def advertising_headers(request: httpx.Request) -> Json:
    return {name: value for name, value in request.headers.items() if name.startswith(("x-consent-", "x-meta-"))}


@pytest.mark.parametrize(("path", "body"), ACCOUNT_MAKERS)
@pytest.mark.parametrize(
    ("category", "sent"),
    [
        (
            "ad_storage",
            {"x-consent-ads": "granted", "x-meta-fbp": "fb.1.1700000000.123", "x-meta-fbc": "fb.1.1700000001.abc"},
        ),
        ("analytics_storage", {}),
    ],
)
async def test_what_makes_an_account_says_what_the_visitor_allows(
    django: FakeDjango, browser: Browser, path: str, body: Json, category: str, sent: Json
) -> None:
    allow(browser, category)
    signed_up = make_session_response({"id": 5})
    event = {"signed_up": True, "signed_up_event_id": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6"}
    tokens = {"session_token": "s", "access_token": "k"}
    django.reply_once({**signed_up, "meta": {**signed_up["meta"], **event, **tokens}})
    django.reply_once(make_user_details(5))

    response = await browser.post(f"{API}/{path}", body)

    assert advertising_headers(django.requests[0]) == sent
    # The browser learns the id of the event, and no token.
    assert response.json() == {**signed_up, "meta": {"is_authenticated": True, **event}}


@pytest.mark.parametrize(("path", "body"), SIGN_UPS)
async def test_a_sign_up_says_nothing_of_advertising_and_forwards_the_pending_flow(
    django: FakeDjango, browser: Browser, path: str, body: Json
) -> None:
    """It makes no account yet: the emailed code does, and says what the visitor allows by then."""
    allow(browser, "ad_storage")
    pending = make_pending_flow("verify_email")
    django.reply(refusal(401, pending))

    response = await browser.post(
        f"{API}/{path}",
        {**body, "marketing_opt_out": True},
        headers={"x-meta-event-id": "0b8e4c6a5f0d4a399d583f2b1c7a9e10"},
    )

    assert response.status_code == 401
    assert response.json() == forwarded(401, "Unauthorized", pending)
    assert url_of(django.last) == f"{UPSTREAM}/{path}"
    assert body_of(django.last) == {**body, "marketing_opt_out": True}
    assert django.last.headers["x-marketing-opt-out"] == "1"
    assert advertising_headers(django.last) == {}


@pytest.mark.parametrize(("path", "body"), [*SIGN_UPS, ("auth/provider/token", PROVIDER_TOKEN)])
async def test_carries_the_refusal_of_marketing_email_the_browser_keeps(
    django: FakeDjango, browser: Browser, path: str, body: Json
) -> None:
    django.reply(refusal(401, make_pending_flow("verify_email")))

    await browser.post(f"{API}/{path}", body)
    browser.keep("marketing-opt-out", "refused")
    await browser.post(f"{API}/{path}", body)

    without, with_refusal = django.requests
    assert "x-marketing-opt-out" not in without.headers
    assert with_refusal.headers["x-marketing-opt-out"] == "1"


@pytest.mark.parametrize(("path", "body"), SIGN_UPS)
async def test_follows_the_forms_own_answer_when_the_kept_refusal_was_taken_back(
    django: FakeDjango, browser: Browser, path: str, body: Json
) -> None:
    browser.keep("marketing-opt-out", "refused")
    django.reply(refusal(401, make_pending_flow("verify_email")))

    await browser.post(f"{API}/{path}", {**body, "marketing_opt_out": False})

    assert "x-marketing-opt-out" not in django.last.headers


async def test_a_sign_in_drops_the_kept_refusal_and_invitation(django: FakeDjango, browser: Browser) -> None:
    browser.keep("marketing-opt-out", "refused")
    browser.keep("referral-code", "AB12CD34EF")
    django.reply_once({**make_session_response({"id": 5}), "meta": {"is_authenticated": True, "access_token": "k"}})
    django.reply_once(make_user_details(5))

    await browser.post(f"{API}/auth/login", {"email": NEW_EMAIL, "password": PASSWORD})

    assert browser.cookie("marketing-opt-out") is None
    assert browser.cookie("referral-code") is None


# --- passkeys ---


async def test_passes_on_the_creation_options_of_a_passkey_sign_up(django: FakeDjango, browser: Browser) -> None:
    options: dict[str, Any] = {
        "publicKey": {
            "challenge": "c2lnbnVw",
            "rp": {"id": "shop.test", "name": "Demo"},
            "user": {"id": "MQ", "name": NEW_EMAIL, "displayName": NEW_EMAIL},
            "pubKeyCredParams": [{"type": "public-key", "alg": -7}],
            "excludeCredentials": [],
            "authenticatorSelection": {
                "residentKey": "required",
                "userVerification": "required",
                "requireResidentKey": True,
            },
            "extensions": {"credProps": True},
        }
    }
    django.reply({"status": 200, "data": {"creation_options": options}, "meta": {"is_authenticated": False}})

    response = await browser.get(f"{API}/auth/webauthn/signup")

    assert response.status_code == 200
    assert response.json()["data"]["creation_options"]["publicKey"]["challenge"] == "c2lnbnVw"


async def test_forwards_the_conflict_of_a_sign_up_with_no_passkey_step_pending(
    django: FakeDjango, browser: Browser
) -> None:
    django.reply(refusal(409, {"status": 409}))

    response = await browser.get(f"{API}/auth/webauthn/signup")

    assert response.status_code == 409
    assert response.json() == forwarded(409, "Conflict", {"status": 409})
