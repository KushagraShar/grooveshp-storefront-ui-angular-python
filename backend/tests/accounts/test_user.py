"""The signed-in shopper: the account and its lists, the addresses, the email choices and the GDPR requests."""

from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from tests.accounts.conftest import Browser, FakeDjango, body_of, refusal, url_of
from tests.accounts.fixtures import (
    Json,
    make_business_profile,
    make_email_preferences,
    make_gift_card,
    make_loyalty_summary,
    make_page,
    make_store,
    make_tier,
    make_user_address,
    make_user_details,
)

UPSTREAM = "http://backend.test/api/v1"
NOT_FOUND = refusal(404, {"detail": "Not found."})


def bearers(django: FakeDjango) -> set[str | None]:
    return {request.headers.get("authorization") for request in django.requests}


# --- the account band ---

SUMMARY = "/api/user/account/summary"
PARTS = {
    f"{UPSTREAM}/order/my_orders": "orders",
    f"{UPSTREAM}/loyalty/summary": "loyalty",
    f"{UPSTREAM}/giftcard/mine": "gift_cards",
    f"{UPSTREAM}/b2b/profile": "business",
}


def answer_summary(django: FakeDjango, **parts: Any) -> None:
    answers = {
        "orders": {**make_page(), "count": 14},
        "loyalty": make_loyalty_summary(pointsBalance=2340, tier=make_tier(2)),
        "gift_cards": [make_gift_card(1, balance=30), make_gift_card(2, balance=12)],
        "business": make_business_profile(),
        **parts,
    }
    django.reply(lambda request: answers[PARTS[url_of(request)]])


async def test_composes_the_account_band_of_four_answers(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    answer_summary(django)

    response = await browser.get(SUMMARY)

    assert response.status_code == 200
    assert response.json() == {
        "ordersCount": 14,
        "loyalty": {"pointsBalance": 2340, "tier": make_tier(2)},
        "giftCardBalance": 42,
        "businessStatus": "APPROVED",
    }
    assert {url_of(request): dict(request.url.params) for request in django.requests} == {
        # The count is all it needs of the orders, and every gift card, not a page of them.
        f"{UPSTREAM}/order/my_orders": {"pageSize": "1"},
        f"{UPSTREAM}/loyalty/summary": {},
        f"{UPSTREAM}/giftcard/mine": {"pagination": "false"},
        f"{UPSTREAM}/b2b/profile": {},
    }
    assert bearers(django) == {"Bearer knox-1"}


async def test_counts_only_active_cards_that_have_not_expired(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    now = datetime.now(UTC)
    answer_summary(
        django,
        gift_cards=[
            make_gift_card(1, balance=20),
            make_gift_card(2, balance=15, status="DISABLED"),
            make_gift_card(3, balance=9, expiresAt=(now - timedelta(seconds=1)).isoformat()),
            make_gift_card(4, balance=5, expiresAt=(now + timedelta(days=1)).isoformat()),
        ],
    )

    assert (await browser.get(SUMMARY)).json()["giftCardBalance"] == 25


@pytest.mark.parametrize(
    ("part", "key"), [("loyalty", "loyalty"), ("gift_cards", "giftCardBalance"), ("business", "businessStatus")]
)
async def test_leaves_out_a_part_django_answers_404_for(
    django: FakeDjango, browser: Browser, part: str, key: str
) -> None:
    await browser.sign_in()
    answer_summary(django, **{part: NOT_FOUND})

    response = await browser.get(SUMMARY)

    assert response.status_code == 200
    assert response.json()["ordersCount"] == 14
    assert response.json()[key] is None


@pytest.mark.parametrize(
    ("off", "path", "key"),
    [
        ("loyalty", "/loyalty/summary", "loyalty"),
        ("giftCards", "/giftcard/mine", "giftCardBalance"),
        # Gift cards are bought from the catalogue.
        ("catalogue", "/giftcard/mine", "giftCardBalance"),
        ("wholesale", "/b2b/profile", "businessStatus"),
    ],
)
async def test_does_not_ask_for_a_part_the_store_has_switched_off(
    django: FakeDjango, browser: Browser, off: str, path: str, key: str
) -> None:
    await browser.sign_in()
    django.store = make_store(off)
    answer_summary(django)

    response = await browser.get(SUMMARY)

    assert response.json()[key] is None
    asked = [url_of(request) for request in django.requests]
    assert len(asked) == 3
    assert f"{UPSTREAM}{path}" not in asked


async def test_the_band_fails_when_a_part_fails_for_another_reason(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    answer_summary(django, loyalty=refusal(500, {"detail": "boom"}))

    assert (await browser.get(SUMMARY)).status_code == 500


# --- details ---


async def test_an_updated_account_is_the_sessions_user(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    before = await browser.session()
    account = make_user_details(5, firstName="Maria")
    django.reply(account)

    response = await browser.ask("PUT", "/api/user/account/5", {"email": account["email"], "firstName": "Maria"})

    assert response.status_code == 200
    assert response.json() == account
    assert (django.last.method, url_of(django.last)) == ("PUT", f"{UPSTREAM}/user/account/5")
    # The shopper is the same one, so the session goes on with its tokens.
    assert await browser.session() == {"user": account, "secure": before["secure"]}


async def test_passes_the_form_of_a_profile_picture_on_as_it_was_sent(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(make_user_details(5))
    content_type = "multipart/form-data; boundary=b"
    form = b'--b\r\nContent-Disposition: form-data; name="image"; filename="me.png"\r\n\r\n\x89PNG\r\n--b--\r\n'

    response = await browser.ask("PATCH", "/api/user/account/5", content=form, headers={"content-type": content_type})

    assert response.status_code == 200
    assert (django.last.method, url_of(django.last)) == ("PATCH", f"{UPSTREAM}/user/account/5")
    assert django.last.content == form
    assert django.last.headers["content-type"] == content_type
    assert (await browser.session())["user"]["email"] == "user5@example.com"


async def test_refuses_a_picture_that_is_no_form(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()

    response = await browser.ask("PATCH", "/api/user/account/5", {"firstName": "Maria"})

    assert response.status_code == 400
    assert django.requests == []


# --- username ---

CHANGE_USERNAME = "/api/user/account/5/change-username"


async def test_changes_the_username_at_django_and_in_the_session(django: FakeDjango, browser: Browser) -> None:
    await browser.hold({"user": {"id": 5, "username": "maria"}, "secure": {"accessToken": "knox-1"}})
    django.reply({"detail": "Username updated."})

    response = await browser.post(CHANGE_USERNAME, {"username": "maria.p"})

    assert response.status_code == 200
    assert url_of(django.last) == f"{UPSTREAM}/user/account/5/change_username"
    assert body_of(django.last) == {"username": "maria.p"}
    assert await browser.session() == {
        "user": {"id": 5, "username": "maria.p"},
        "secure": {"accessToken": "knox-1"},
    }


async def test_a_taken_username_is_refused_in_djangos_words_and_the_old_one_stays(
    django: FakeDjango, browser: Browser
) -> None:
    await browser.hold({"user": {"id": 5, "username": "maria"}, "secure": {"accessToken": "knox-1"}})
    refused = {"detail": "Username already taken."}
    django.reply(refusal(409, refused))

    response = await browser.post(CHANGE_USERNAME, {"username": "maria.p"})

    assert response.status_code == 409
    assert response.json() == refused
    assert (await browser.session())["user"]["username"] == "maria"


async def test_refuses_a_username_with_characters_django_refuses(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()

    response = await browser.post(CHANGE_USERNAME, {"username": "maria p!"})

    assert response.status_code == 400
    assert django.requests == []


# --- GDPR ---

DOWNLOAD = "/api/user/account/7/data-exports/3/download"
DELETE_ACCOUNT = "/api/user/account/5/delete-account"


async def test_sends_a_data_export_as_an_attachment(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(httpx.Response(200, content=b'{"profile":"theirs"}', headers={"content-type": "application/json"}))

    response = await browser.get(DOWNLOAD)

    assert response.status_code == 200
    assert response.content == b'{"profile":"theirs"}'
    assert response.headers["content-type"] == "application/json"
    assert response.headers["content-disposition"] == 'attachment; filename="data-export-3.json"'
    assert url_of(django.last) == f"{UPSTREAM}/user/account/7/data_exports/3/download"
    assert django.last.headers["authorization"] == "Bearer knox-1"


@pytest.mark.parametrize("status", [401, 404, 410])
async def test_keeps_djangos_refusal_of_a_data_export(django: FakeDjango, browser: Browser, status: int) -> None:
    await browser.sign_in()
    django.reply(refusal(status, {"detail": "refused", "code": "download_expired"}))

    assert (await browser.get(DOWNLOAD)).status_code == status


async def test_answers_502_for_a_data_export_without_bytes(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(httpx.Response(200, headers={"content-type": "application/json"}))

    assert (await browser.get(DOWNLOAD)).status_code == 502


@pytest.mark.parametrize(
    "path", ["/api/user/account/abc/data-exports/3/download", "/api/user/account/7/data-exports/abc/download"]
)
async def test_refuses_a_malformed_id_without_asking_django(django: FakeDjango, browser: Browser, path: str) -> None:
    await browser.sign_in()

    assert (await browser.get(path)).status_code == 400
    assert django.requests == []


async def test_a_queued_deletion_signs_the_shopper_out(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply({"detail": "Deletion scheduled."})

    response = await browser.post(DELETE_ACCOUNT, {"confirmation": "DELETE"})

    assert response.status_code == 200
    assert response.json() == {"detail": "Deletion scheduled."}
    assert url_of(django.last) == f"{UPSTREAM}/user/account/5/delete_account"
    assert body_of(django.last) == {"confirmation": "DELETE"}
    assert django.last.headers["authorization"] == "Bearer knox-1"
    # Django reads the shopper's recent reauthentication in this session.
    assert django.last.headers["x-session-token"] == "sess-1"
    assert await browser.session() == {}


@pytest.mark.parametrize(
    ("status", "refused"),
    [
        (400, {"detail": "Wrong confirmation."}),
        (
            403,
            {"detail": "Confirm it is you.", "code": "reauthentication_required", "flows": [{"id": "reauthenticate"}]},
        ),
    ],
)
async def test_a_refused_deletion_keeps_the_shopper_signed_in(
    django: FakeDjango, browser: Browser, status: int, refused: Json
) -> None:
    await browser.sign_in()
    before = await browser.session()
    django.reply(refusal(status, refused))

    response = await browser.post(DELETE_ACCOUNT, {"confirmation": "DELETE"})

    assert response.status_code == status
    assert response.json() == refused
    assert await browser.session() == before


async def test_refuses_an_empty_confirmation_of_a_deletion(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()

    assert (await browser.post(DELETE_ACCOUNT, {"confirmation": ""})).status_code == 400
    assert django.requests == []


# --- addresses ---


async def test_lists_the_addresses_one_without_a_region_included(django: FakeDjango, browser: Browser) -> None:
    """A region is required only where the country has any. Read as a string, one address emptied the whole list."""
    await browser.sign_in()
    django.reply(make_page(make_user_address(1), make_user_address(2, country="CY", region=None)))

    response = await browser.get("/api/user/addresses")

    assert response.status_code == 200
    assert [(address["id"], address["region"]) for address in response.json()["results"]] == [(1, "GR-I"), (2, None)]
    assert url_of(django.last) == f"{UPSTREAM}/user/address"
    assert bearers(django) == {"Bearer knox-1"}


async def test_a_deleted_address_answers_204(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(httpx.Response(204))

    response = await browser.ask("DELETE", "/api/user/addresses/5")

    assert response.status_code == 204
    assert (django.last.method, url_of(django.last)) == ("DELETE", f"{UPSTREAM}/user/address/5")


async def test_makes_an_address_the_main_one(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(make_user_address(5, isMain=True))

    await browser.post("/api/user/addresses/5/set-main")

    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/user/address/5/set_main")


# --- email choices ---

PREFERENCES = "/api/user/email-preferences"


async def test_reads_the_email_choices_as_the_customer(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(make_email_preferences())

    response = await browser.get(PREFERENCES)

    assert response.json() == make_email_preferences()
    assert (django.last.method, url_of(django.last)) == ("GET", f"{UPSTREAM}/user/email-preferences")
    assert bearers(django) == {"Bearer knox-1"}


async def test_sends_a_choice_and_answers_the_whole_list(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    after = make_email_preferences({"key": "user.reengagement", "title": "Μας λείπετε", "enabled": True})
    django.reply(after)
    choice = {"types": [{"key": "user.reengagement", "enabled": True}]}

    response = await browser.ask("PATCH", PREFERENCES, choice)

    assert response.json() == after
    assert django.last.method == "PATCH"
    assert body_of(django.last) == choice


async def test_refuses_a_choice_without_a_key(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()

    assert (await browser.ask("PATCH", PREFERENCES, {"types": [{"enabled": True}]})).status_code == 400
    assert django.requests == []


async def test_passes_on_the_refusal_of_an_email_type_the_store_does_not_offer(
    django: FakeDjango, browser: Browser
) -> None:
    await browser.sign_in()
    refused = {"detail": "Not an email type you can choose: x.", "code": "unknown_email_type"}
    django.reply(refusal(400, refused))

    response = await browser.ask("PATCH", PREFERENCES, {"types": [{"key": "x", "enabled": True}]})

    assert response.status_code == 400
    assert response.json() == refused
