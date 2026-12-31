"""Notices on the customer's devices, the in-app notifications, and the ticket of their socket."""

import httpx
import pytest

from tests.accounts.conftest import Browser, FakeDjango, body_of, refusal, url_of
from tests.accounts.fixtures import make_store

UPSTREAM = "http://backend.test/api/v1/notification"
ENDPOINT = "https://push.example/send/abc"
SUBSCRIPTION = {"endpoint": ENDPOINT, "keys": {"p256dh": "B" * 87, "auth": "a" * 22}, "language": "el"}
DEVICE = {
    "id": 7,
    "family": "Chrome",
    "language": "el",
    "created": "2026-01-02T10:00:00+02:00",
    "lastDelivered": None,
    "current": True,
}


@pytest.fixture(autouse=True)
async def _signed_in(browser: Browser) -> None:
    await browser.sign_in()


async def test_registers_the_browser_as_the_customer_and_answers_204(django: FakeDjango, browser: Browser) -> None:
    django.reply(httpx.Response(204))

    response = await browser.post("/api/notification/push/subscribe", SUBSCRIPTION)

    assert response.status_code == 204
    assert response.content == b""
    assert (django.last.method, url_of(django.last)) == ("POST", f"{UPSTREAM}/push/subscribe")
    assert body_of(django.last) == SUBSCRIPTION
    assert django.last.headers["authorization"] == "Bearer knox-1"


async def test_refuses_a_subscription_without_its_keys(django: FakeDjango, browser: Browser) -> None:
    response = await browser.post("/api/notification/push/subscribe", {"endpoint": ENDPOINT, "language": "el"})

    assert response.status_code == 400
    assert django.requests == []


async def test_passes_djangos_refusal_of_a_subscription_on(django: FakeDjango, browser: Browser) -> None:
    refused = {"endpoint": ["Not a push service."]}
    django.reply(refusal(400, refused))

    response = await browser.post("/api/notification/push/subscribe", SUBSCRIPTION)

    assert response.status_code == 400
    assert response.json() == refused


async def test_removes_the_browser_even_while_the_store_has_notices_off(django: FakeDjango, browser: Browser) -> None:
    django.store = make_store("webPush")
    django.reply(httpx.Response(204))

    response = await browser.post("/api/notification/push/unsubscribe", {"endpoint": ENDPOINT})

    assert response.status_code == 204
    assert url_of(django.last) == f"{UPSTREAM}/push/unsubscribe"
    assert body_of(django.last) == {"endpoint": ENDPOINT}


async def test_lists_the_customers_devices(django: FakeDjango, browser: Browser) -> None:
    django.reply([DEVICE])

    response = await browser.post("/api/notification/push/devices", {"endpoint": ENDPOINT})

    assert response.status_code == 200
    # The date stays as it was sent.
    assert response.json() == [DEVICE]


async def test_answers_422_to_what_is_no_list_of_devices(django: FakeDjango, browser: Browser) -> None:
    django.reply([{"id": 7}])

    response = await browser.post("/api/notification/push/devices", {"endpoint": ENDPOINT})

    assert response.status_code == 422


async def test_removes_one_device(django: FakeDjango, browser: Browser) -> None:
    django.reply(httpx.Response(204))

    response = await browser.ask("DELETE", "/api/notification/push/devices/7")

    assert response.status_code == 204
    assert (django.last.method, url_of(django.last)) == ("DELETE", f"{UPSTREAM}/push/devices/7")


async def test_refuses_a_device_id_that_is_no_number(django: FakeDjango, browser: Browser) -> None:
    assert (await browser.ask("DELETE", "/api/notification/push/devices/abc")).status_code == 400
    assert django.requests == []


async def test_reads_the_unseen_count_and_not_a_notification_of_that_name(django: FakeDjango, browser: Browser) -> None:
    django.reply({"count": 3})

    response = await browser.get("/api/notification/user/unseen-count")

    assert response.json() == {"count": 3}
    assert url_of(django.last) == f"{UPSTREAM}/user/unseen_count"


async def test_marks_notifications_as_seen(django: FakeDjango, browser: Browser) -> None:
    django.reply({"success": True})

    response = await browser.post("/api/notification/user/mark-as-seen", {"notificationUserIds": [1, 2]})

    assert response.status_code == 200
    assert url_of(django.last) == f"{UPSTREAM}/user/mark_as_seen"
    assert body_of(django.last) == {"notificationUserIds": [1, 2]}


async def test_a_deleted_notification_is_said_to_be(django: FakeDjango, browser: Browser) -> None:
    django.reply(httpx.Response(204))

    response = await browser.ask("DELETE", "/api/notification/user/4")

    assert response.json() == {"success": True}
    assert (django.last.method, url_of(django.last)) == ("DELETE", f"{UPSTREAM}/user/4")


async def test_mints_a_ticket_for_the_socket_with_the_access_token_alone(django: FakeDjango, browser: Browser) -> None:
    ticket = {"ticket": "one-use", "expiresIn": 60}
    django.reply(ticket)

    response = await browser.get("/api/websocket/user/ticket")

    assert response.json() == ticket
    assert (django.last.method, url_of(django.last)) == ("POST", "http://backend.test/api/v1/websocket/ticket")
    assert django.last.headers["authorization"] == "Bearer knox-1"
    assert "x-session-token" not in django.last.headers
