"""Social sign-in: to the provider with a state, back with a code, and the tokens in the sealed session only."""

from typing import Any
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest

from app.core.oauth import OAUTH_PROCESS_COOKIE
from app.core.oauth_client import STATE_COOKIE
from tests.accounts.conftest import Browser, FakeDjango, refusal, url_of
from tests.accounts.fixtures import (
    LOGGED_OUT,
    Json,
    make_all_auth_config,
    make_provider,
    make_session_response,
    make_user_details,
)

CALLBACK_PAGE = "/account/provider/callback"
CONFIG_URL = "http://backend.test/_allauth/app/v1/config"
STATE = "the-state"
TOKEN_URLS = {
    "google": "https://oauth2.googleapis.com/token",
    "facebook": "https://graph.facebook.com/v27.0/oauth/access_token",
}
PROFILE_URLS = {
    "google": "https://www.googleapis.com/oauth2/v3/userinfo",
    "facebook": "https://graph.facebook.com/v27.0/me",
}
PROVIDERS = ["google", "facebook"]


def redirect_of(response: httpx.Response) -> tuple[str, dict[str, str]]:
    """Where a redirect leads: the address, and the query apart."""
    assert response.status_code == 302
    parts = urlsplit(response.headers["location"])
    address = f"{parts.scheme}://{parts.netloc}{parts.path}" if parts.netloc else parts.path
    return address, {name: values[0] for name, values in parse_qs(parts.query).items()}


def offer(django: FakeDjango, *providers: Json, token: Any = None, profile: Any = None) -> None:
    """A store that offers these providers, which take the code unless `token` or `profile` says otherwise."""
    config = make_all_auth_config(
        socialaccount={"providers": list(providers) or [make_provider("google"), make_provider("facebook")]}
    )

    def answer(request: httpx.Request) -> Any:
        address = url_of(request)
        if address in TOKEN_URLS.values():
            return token or {"access_token": "provider-token", "id_token": "id"}
        if address in PROFILE_URLS.values():
            return profile or {"id": "1", "name": "Shopper"}
        assert address == CONFIG_URL
        return config

    django.reply(answer)


def asked_outside(django: FakeDjango) -> list[httpx.Request]:
    return [request for request in django.requests if request.url.host != "backend.test"]


async def come_back(browser: Browser, provider: str, query: str = f"code=the-code&state={STATE}") -> httpx.Response:
    """The provider sends the browser back, which kept the state it was sent away with."""
    browser.keep(STATE_COOKIE, STATE)
    return await browser.get(f"/auth/{provider}?{query}")


# --- to the provider ---


@pytest.mark.parametrize(
    ("provider", "address", "query"),
    [
        (
            "google",
            "https://accounts.google.com/o/oauth2/v2/auth",
            {"response_type": "code", "client_id": "google-app", "scope": "email openid profile"},
        ),
        (
            "facebook",
            "https://www.facebook.com/v27.0/dialog/oauth",
            {"client_id": "fb-app", "scope": "email public_profile"},
        ),
    ],
)
async def test_sends_the_shopper_to_the_provider_with_a_state(
    django: FakeDjango, browser: Browser, provider: str, address: str, query: Json
) -> None:
    offer(django)

    response = await browser.get(f"/auth/{provider}?process=connect")

    leads_to, sent = redirect_of(response)
    assert leads_to == address
    state = sent.pop("state")
    assert len(state) >= 32
    assert browser.cookie(STATE_COOKIE) == state
    assert sent == {**query, "redirect_uri": f"https://shop.test/auth/{provider}"}
    assert asked_outside(django) == []


async def test_comes_back_to_the_apps_public_origin_when_one_is_set(
    django: FakeDjango, browser: Browser, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("APP_URL", "https://www.shop.example/some/path")
    offer(django)

    _, sent = redirect_of(await browser.get("/auth/google"))

    assert sent["redirect_uri"] == "https://www.shop.example/auth/google"


@pytest.mark.parametrize(
    ("query", "kept"),
    [("?process=connect", "connect"), ("?process=login", "login"), ("", "login"), ("?process=x", "login")],
)
async def test_remembers_what_the_shopper_came_for_for_five_minutes(
    django: FakeDjango, browser: Browser, query: str, kept: str
) -> None:
    offer(django)

    response = await browser.get(f"/auth/google{query}")

    line = next(line for line in response.headers.get_list("set-cookie") if line.startswith(OAUTH_PROCESS_COOKIE))
    assert line.startswith(f"{OAUTH_PROCESS_COOKIE}={kept};")
    assert {"Max-Age=300", "HttpOnly", "SameSite=Lax"} <= set(line.split("; "))


@pytest.mark.parametrize(
    "providers",
    [
        pytest.param([make_provider("google")], id="not listed"),
        pytest.param([make_provider("facebook", client_id="")], id="listed without a client id, so without a button"),
        pytest.param([make_provider("facebook", flows=["provider_redirect"])], id="without the token flow"),
    ],
)
async def test_answers_404_for_a_provider_the_store_does_not_offer(
    django: FakeDjango, browser: Browser, providers: list[Json]
) -> None:
    offer(django, *providers)

    response = await browser.get("/auth/facebook")

    assert response.status_code == 404
    assert url_of(django.last) == CONFIG_URL
    assert django.last.headers["x-forwarded-host"] == "shop.test"


async def test_answers_404_when_the_store_has_social_sign_in_off(django: FakeDjango, browser: Browser) -> None:
    django.reply(make_all_auth_config(socialaccount=None))

    assert (await browser.get("/auth/google")).status_code == 404


async def test_starts_no_flow_when_the_config_cannot_be_read(django: FakeDjango, browser: Browser) -> None:
    django.reply(refusal(500, {"detail": "boom"}))

    assert (await browser.get("/auth/google")).status_code == 500


# --- back from it ---


@pytest.mark.parametrize("provider", PROVIDERS)
async def test_keeps_the_tokens_in_the_session_and_out_of_the_address(
    django: FakeDjango, browser: Browser, provider: str
) -> None:
    offer(django)

    response = await come_back(browser, provider)

    assert redirect_of(response) == (CALLBACK_PAGE, {"provider": provider, "process": "login"})
    exchange, profile = asked_outside(django)
    assert (exchange.method, url_of(exchange)) == ("POST", TOKEN_URLS[provider])
    form = {name: values[0] for name, values in parse_qs(exchange.content.decode()).items()}
    assert form["grant_type"] == "authorization_code"
    assert form["code"] == "the-code"
    assert form["redirect_uri"] == f"https://shop.test/auth/{provider}"
    assert url_of(profile) == PROFILE_URLS[provider]
    session = await browser.session()
    assert session["secure"].pop("generation")
    assert session["secure"]["oauthParams"] == {
        "provider": provider,
        "access_token": "provider-token",
        "id_token": "id",
        "client_id": form["client_id"],
        "process": "login",
    }
    assert browser.cookie(STATE_COOKIE) is None


async def test_tells_no_one_outside_who_the_visitor_is(django: FakeDjango, browser: Browser) -> None:
    offer(django)
    await browser.sign_in()

    await come_back(browser, "google")

    told = {"x-forwarded-host", "x-forwarded-for", "x-session-token", "x-internal-token", "cookie"}
    assert all(told.isdisjoint(request.headers) for request in asked_outside(django))


async def test_proves_to_meta_that_the_call_is_the_apps_own(django: FakeDjango, browser: Browser) -> None:
    offer(django)

    await come_back(browser, "facebook")

    # HMAC-SHA256 of the token with the app's secret.
    assert asked_outside(django)[1].url.params["appsecret_proof"] == (
        "30bca28a71533a2e8662cf7b49f57c807a51e04dda645f6da8333209b86877c3"
    )


async def test_a_connect_keeps_the_signed_in_shoppers_session(django: FakeDjango, browser: Browser) -> None:
    offer(django)
    await browser.sign_in()
    browser.keep(OAUTH_PROCESS_COOKIE, "connect")

    response = await come_back(browser, "google")

    assert redirect_of(response)[1] == {"provider": "google", "process": "connect"}
    session = await browser.session()
    assert session["user"] == {"id": 5}
    assert (session["secure"]["sessionToken"], session["secure"]["accessToken"]) == ("sess-1", "knox-1")
    assert session["secure"]["oauthParams"]["process"] == "connect"
    assert browser.cookie(OAUTH_PROCESS_COOKIE) is None


@pytest.mark.parametrize("value", ["admin", "Connect"])
async def test_reads_a_forged_process_as_a_sign_in(django: FakeDjango, browser: Browser, value: str) -> None:
    offer(django)
    browser.keep(OAUTH_PROCESS_COOKIE, value)

    assert redirect_of(await come_back(browser, "google"))[1]["process"] == "login"


async def test_leaves_out_a_token_the_provider_did_not_give(django: FakeDjango, browser: Browser) -> None:
    offer(django, token={"access_token": "provider-token", "id_token": None})

    await come_back(browser, "facebook")

    assert "id_token" not in (await browser.session())["secure"]["oauthParams"]


@pytest.mark.parametrize(
    ("query", "token"),
    [
        pytest.param("error=access_denied", None, id="the shopper said no"),
        pytest.param("code=the-code&state=forged", None, id="the state is not ours"),
        pytest.param("code=the-code", None, id="no state came back"),
        pytest.param(
            f"code=the-code&state={STATE}", refusal(400, {"error": "invalid_grant"}), id="the provider refused the code"
        ),
    ],
)
async def test_lands_on_the_failure(django: FakeDjango, browser: Browser, query: str, token: Any) -> None:
    offer(django, token=token)
    browser.keep(OAUTH_PROCESS_COOKIE, "connect")

    response = await come_back(browser, "google", query)

    assert redirect_of(response) == (CALLBACK_PAGE, {"provider": "google", "error": "oauth_error"})
    assert browser.cookie(OAUTH_PROCESS_COOKIE) is None
    assert await browser.session() == {}


async def test_lands_on_the_failure_when_the_apps_credentials_are_not_set(
    django: FakeDjango, browser: Browser, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("OAUTH_GOOGLE_CLIENT_SECRET", "")
    offer(django)

    response = await browser.get("/auth/google")

    assert redirect_of(response) == (CALLBACK_PAGE, {"provider": "google", "error": "oauth_error"})


async def test_a_failure_at_the_provider_names_no_secret(django: FakeDjango, browser: Browser) -> None:
    """The profile's address carries the shopper's token."""
    offer(django, profile=refusal(500, {"error": "down"}))

    response = await come_back(browser, "facebook")

    assert response.status_code == 500
    assert "provider-token" not in response.text


async def test_lands_on_the_failure_when_the_shopper_has_signed_out_since(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()

    async def sign_out_meanwhile(_request: httpx.Request) -> Json:
        django.reply_once(refusal(401, LOGGED_OUT))
        await browser.ask("DELETE", "/api/_allauth/app/v1/auth/session")
        return make_all_auth_config()

    offer(django)
    django.reply_once(sign_out_meanwhile)

    response = await come_back(browser, "google")

    assert redirect_of(response)[1] == {"provider": "google", "error": "oauth_error"}
    assert await browser.session() == {}


# --- the callback page's call ---

OAUTH_PARAMS = {"provider": "google", "process": "login", "access_token": "provider-token"}


@pytest.mark.usefixtures("django")
async def test_hands_the_params_over_once_and_keeps_the_rest_of_the_session(browser: Browser) -> None:
    await browser.hold({"user": {"id": 5}, "secure": {"accessToken": "knox-1", "oauthParams": OAUTH_PARAMS}})

    response = await browser.get("/api/auth/oauth-params")
    again = await browser.get("/api/auth/oauth-params")

    assert response.status_code == 200
    assert response.json() == OAUTH_PARAMS
    assert again.status_code == 404
    session = await browser.session()
    assert session["secure"].pop("generation")
    assert session == {"user": {"id": 5}, "secure": {"accessToken": "knox-1"}}


@pytest.mark.usefixtures("django")
async def test_has_no_params_for_a_visitor_without_a_session_and_creates_none(browser: Browser) -> None:
    response = await browser.get("/api/auth/oauth-params")

    assert response.status_code == 404
    assert response.headers.get_list("set-cookie") == []


async def test_a_whole_sign_in_with_a_provider(django: FakeDjango, browser: Browser) -> None:
    """From the provider's button to the signed-in session, as the browser goes through it."""
    offer(django)
    away = redirect_of(await browser.get("/auth/google"))[1]
    await browser.get(f"/auth/google?code=the-code&state={away['state']}")
    params = (await browser.get("/api/auth/oauth-params")).json()
    answer = make_session_response({"id": 5})
    django.reply_once({**answer, "meta": {**answer["meta"], "session_token": "s", "access_token": "k"}})
    django.reply_once(make_user_details(5))

    response = await browser.post(
        "/api/_allauth/app/v1/auth/provider/token",
        {
            "provider": params["provider"],
            "process": params["process"],
            "token": {"client_id": params["client_id"], "id_token": params["id_token"]},
        },
    )

    assert response.status_code == 200
    session = await browser.session()
    assert session["user"]["id"] == 5
    assert session["secure"].keys() == {"sessionToken", "accessToken", "generation"}
