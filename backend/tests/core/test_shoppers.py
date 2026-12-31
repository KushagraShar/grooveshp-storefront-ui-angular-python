"""What this server settles about a shopper before any page: their session, a friend's invitation, no accounts."""

import httpx
import pytest

from app.core.sealed_cookie import seal, unseal
from app.schemas.django import ApiV1SettingsPublicRetrieveResponse
from tests.commerce.samples import Json, sample
from tests.commerce.shop import set_cookies
from tests.core.site import HOST, Upstreams, Visitor

SESSION = "/api/_auth/session"


def cookie_set_by(response: httpx.Response, name: str) -> str | None:
    return next((line for line in set_cookies(response) if line.startswith(f"{name}=")), None)


# --- the session route ---


async def test_a_visitor_without_a_session_gets_none(visitor: Visitor) -> None:
    response = await visitor.get(SESSION)
    assert (response.json(), set_cookies(response)) == ({}, [])
    assert response.headers["cache-control"] == "private, no-store"


async def test_the_browser_is_told_who_is_signed_in_and_not_their_tokens(visitor: Visitor) -> None:
    visitor.sign_in(user_id=7)
    response = await visitor.get(SESSION)
    assert response.json()["user"] == {"id": 7}
    assert response.json()["id"]
    assert "secure" not in response.json()
    assert "knox-1" not in response.text


async def test_a_cookie_that_is_no_session_is_a_new_one(visitor: Visitor) -> None:
    visitor.cookies["nuxt-auth-session"] = "forged"
    assert "user" not in (await visitor.get(SESSION)).json()


async def test_signing_out_ends_the_session_for_answers_on_their_way_too(visitor: Visitor) -> None:
    visitor.sign_in()
    response = await visitor.ask("DELETE", SESSION)
    assert response.json() == {"loggedOut": True}
    cleared = cookie_set_by(response, "nuxt-auth-session")
    assert cleared is not None
    assert cleared.startswith("nuxt-auth-session=;")
    assert "HttpOnly" in cleared


async def test_signing_out_twice_is_no_failure(visitor: Visitor) -> None:
    response = await visitor.ask("DELETE", SESSION)
    assert (response.json(), set_cookies(response)) == ({"loggedOut": True}, [])


async def test_a_signed_in_shoppers_requests_are_known_in_the_log(visitor: Visitor, lines: list[Json]) -> None:
    visitor.sign_in(user_id=7)
    await visitor.get("/cart")
    assert lines[-1]["user"] == {"id": 7}
    visitor.cookies.clear()
    await visitor.get("/cart")
    assert "user" not in lines[-1]


# --- a store without customer accounts ---

ACCOUNT_SURFACES = [
    ("GET", "/api/_allauth/app/v1/config"),
    ("POST", "/api/_allauth/app/v1/auth/login"),
    ("GET", "/api/user/account"),
    ("GET", "/auth/google"),
    ("GET", "/api/websocket/user"),
    ("GET", "/.well-known/oauth-protected-resource"),
]


@pytest.mark.parametrize(("method", "path"), ACCOUNT_SURFACES)
async def test_has_none_of_their_addresses(visitor: Visitor, site: Upstreams, method: str, path: str) -> None:
    site.switch_off("customerAccounts")
    response = await visitor.ask(method, path)
    assert (response.status_code, response.json()["message"]) == (404, "Not Found")
    # Nothing of accounts: only whether an address that is not the API's has moved.
    assert {call.path for call in site.calls} <= {"/redirects"}


async def test_ends_a_session_from_before_with_the_next_page(visitor: Visitor, site: Upstreams) -> None:
    site.switch_off("customerAccounts")
    visitor.sign_in()
    visitor.cookies["cart-id"] = "6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f"
    asked = await visitor.get(SESSION)
    assert (asked.json(), set_cookies(asked)) == ({}, [])
    page = await visitor.load("/")
    assert cookie_set_by(page, "nuxt-auth-session") is not None
    assert cookie_set_by(page, "cart-id") is None


async def test_writes_nothing_for_a_guest(visitor: Visitor, site: Upstreams) -> None:
    site.switch_off("customerAccounts")
    assert set_cookies(await visitor.load("/")) == []


async def test_a_name_that_only_starts_alike_is_no_account(visitor: Visitor, site: Upstreams) -> None:
    site.switch_off("customerAccounts")
    assert (await visitor.get("/authors")).status_code == 200


# --- a friend's invitation ---


@pytest.fixture
def paying(site: Upstreams) -> Upstreams:
    """A store that pays both sides of an invitation."""
    values = {"loyaltyReferralReferrerPoints": 100, "loyaltyReferralFriendPoints": 50, "loyaltyReferralMaxFriends": 5}
    answer = sample(ApiV1SettingsPublicRetrieveResponse)
    site.answers["/settings/public"] = {**answer, "values": {**answer["values"], **values}}
    return site


async def test_an_invitation_is_kept_and_taken_out_of_the_address(visitor: Visitor, paying: Upstreams) -> None:
    response = await visitor.get("/en/products/1/a?utm=1&ref=FRIEND1&page=2")
    assert (response.status_code, response.headers["location"]) == (302, "/en/products/1/a?utm=1&page=2")
    assert response.headers["cache-control"] == "private, no-store"
    kept = cookie_set_by(response, "referral-code")
    assert kept is not None
    assert kept.startswith("referral-code=FRIEND1; Max-Age=2592000; Path=/")
    # The sign-up page reads it.
    assert "HttpOnly" not in kept
    assert paying.renders == []


async def test_the_first_invitation_wins(visitor: Visitor, paying: Upstreams) -> None:
    visitor.cookies["referral-code"] = "FIRST"
    response = await visitor.get("/?ref=SECOND")
    assert (response.headers["location"], set_cookies(response)) == ("/", [])


async def test_a_signed_in_shopper_needs_none(visitor: Visitor, paying: Upstreams) -> None:
    visitor.sign_in()
    response = await visitor.get("/?ref=FRIEND1")
    assert (response.status_code, cookie_set_by(response, "referral-code")) == (302, None)


@pytest.mark.parametrize("code", ["not%20a%20code", "x" * 21, "", "a%0A"])
async def test_what_is_no_code_is_taken_out_and_not_kept(visitor: Visitor, paying: Upstreams, code: str) -> None:
    response = await visitor.get(f"/?ref={code}")
    assert (response.status_code, response.headers["location"], set_cookies(response)) == (302, "/", [])


async def test_it_never_leads_off_the_store(visitor: Visitor, paying: Upstreams) -> None:
    location = (await visitor.get(f"http://{HOST}//elsewhere.test/a?ref=FRIEND1")).headers["location"]
    assert location == "/elsewhere.test/a"


@pytest.mark.parametrize("path", ["/api/_context?ref=FRIEND1", "/"])
async def test_other_requests_pass(visitor: Visitor, paying: Upstreams, path: str) -> None:
    assert (await visitor.get(path)).status_code == 200


async def test_a_store_that_pays_nothing_leaves_the_address_alone(visitor: Visitor, paying: Upstreams) -> None:
    paying.answers["/settings/public"]["values"]["loyaltyReferralFriendPoints"] = 0  # type: ignore[index,call-overload]
    assert (await visitor.get("/?ref=FRIEND1")).status_code == 200


async def test_so_does_one_without_the_programme(visitor: Visitor, paying: Upstreams) -> None:
    paying.switch_off("loyalty")
    assert (await visitor.get("/?ref=FRIEND1")).status_code == 200
    assert paying.calls_to("/settings/public") == []


async def test_and_one_whose_terms_cannot_be_read(visitor: Visitor, paying: Upstreams) -> None:
    paying.answers["/settings/public"] = httpx.Response(500)
    response = await visitor.get("/?ref=FRIEND1")
    assert (response.status_code, set_cookies(response)) == (200, [])


def test_a_sealed_value_opens_for_its_own_purpose_alone() -> None:
    sealed = seal({"id": 1}, "user-session")
    assert unseal(sealed, "user-session") == {"id": 1}
    assert unseal(sealed, "builder-session") is None
    assert unseal(f"{sealed[:-2]}xx", "user-session") is None
