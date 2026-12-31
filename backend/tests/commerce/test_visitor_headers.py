"""What a call tells Django about the visitor: their ad consent and the invitation they came with."""

from typing import Any

import pytest

from app.core.context import RequestContext
from app.core.meta_capi import ad_consent_headers, browse_event_headers
from app.core.referral import forget_referral_code, referral_code_of, referral_headers
from app.settings import get_settings
from app.shared.cookie_control import COOKIE_CONTROL
from tests.commerce.samples import Json
from tests.commerce.shop import HOST, Shop

EVENT_ID = "0b8e4c6a-5f0d-4a39-9d58-3f2b1c7a9e10"
DECIDED = f"ncc_c={COOKIE_CONTROL.all_ids}"


def visit(cookie: str = "", tenant: Json | None = None, **headers: str) -> RequestContext:
    sent = {"host": HOST, "cookie": cookie, **{name.replace("_", "-"): value for name, value in headers.items()}}
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "query_string": b"",
        "headers": [(name.encode(), value.encode()) for name, value in sent.items()],
    }

    async def receive() -> Any:
        raise AssertionError("This request has no body")

    ctx = RequestContext(scope, receive)
    ctx.tenant = tenant
    return ctx


# --- ad consent ---


def test_sends_the_consent_the_pixels_cookies_and_the_event_id() -> None:
    cookie = f"{DECIDED}; ncc_e=n~ad_storage~analytics_storage; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc"

    assert ad_consent_headers(visit(cookie, x_meta_event_id=EVENT_ID)) == {
        "X-Consent-Ads": "granted",
        "X-Meta-Fbp": "fb.1.1700000000.123",
        "X-Meta-Fbc": "fb.1.1700000001.abc",
        "X-Meta-Event-Id": EVENT_ID,
    }


@pytest.mark.parametrize(
    "cookie",
    [
        "_fbp=fb.1.1.1; _fbc=fb.1.2.abc",
        f"{DECIDED}; ncc_e=n~analytics_storage; _fbp=fb.1.1.1",
        f"{DECIDED}; ncc_e=ad_storage_extra~ad_user_data; _fbp=fb.1.1.1",
        f"{DECIDED}; ncc_e=; _fbp=fb.1.1.1",
        # An old grant is none: the banner named other categories then, or was never answered.
        "ncc_e=n~ad_storage; _fbp=fb.1.1.1",
        f"{DECIDED}security_storage; ncc_e=n~ad_storage; _fbp=fb.1.1.1",
        "ncc_c=nad_storage; ncc_e=n~ad_storage; _fbp=fb.1.1.1",
        "ncc_c=0; ncc_e=n~ad_storage; _fbp=fb.1.1.1",
    ],
)
def test_sends_nothing_without_a_current_grant(cookie: str) -> None:
    assert ad_consent_headers(visit(cookie, x_meta_event_id=EVENT_ID)) == {}


@pytest.mark.parametrize("event_id", ["not-a-uuid", EVENT_ID.replace("-", "")[1:], f"{EVENT_ID}-x", ""])
def test_drops_an_event_id_that_is_none_and_keeps_the_consent(event_id: str) -> None:
    assert ad_consent_headers(visit(f"{DECIDED}; ncc_e=ad_storage", x_meta_event_id=event_id)) == {
        "X-Consent-Ads": "granted"
    }


def test_passes_the_pixels_own_id_on_as_sent() -> None:
    pixel_id = EVENT_ID.replace("-", "").upper()

    headers = ad_consent_headers(visit(f"{DECIDED}; ncc_e=ad_storage", x_meta_event_id=pixel_id))

    assert headers["X-Meta-Event-Id"] == pixel_id


@pytest.mark.parametrize(
    ("services", "granted"), [("ncc_s=Meta~TikTok; ", True), ("ncc_s=Meta; ", False), ("", False), ("ncc_s=; ", False)]
)
def test_a_grant_covers_the_services_the_banner_named(services: str, granted: bool) -> None:
    tenant = {"metaPixelId": "1234567890", "tiktokPixelId": "C0TIKTOK"}

    headers = ad_consent_headers(visit(f"{DECIDED}; {services}ncc_e=n~ad_storage", tenant))

    assert bool(headers) is granted


# --- an event of the browser's own pixel ---

CONSENTED = f"{DECIDED}; ncc_s=Meta; ncc_e=n~ad_storage; _fbp=fb.1.1.1"
WITH_PIXEL = {"metaPixelId": "123"}


def test_reports_an_event_beside_the_browsers_own() -> None:
    assert browse_event_headers(visit(CONSENTED, WITH_PIXEL, x_meta_event_id=EVENT_ID)) == {
        "X-Consent-Ads": "granted",
        "X-Meta-Fbp": "fb.1.1.1",
        "X-Meta-Event-Id": EVENT_ID,
    }


@pytest.mark.parametrize(
    ("cookie", "event_id", "tenant"),
    [
        (f"{DECIDED}; ncc_s=Meta; ncc_e=n~analytics_storage", EVENT_ID, WITH_PIXEL),
        ("_fbp=fb.1.1.1", EVENT_ID, WITH_PIXEL),
        # Without the id Meta would count the event twice.
        (CONSENTED, "", WITH_PIXEL),
        (CONSENTED, "nope", WITH_PIXEL),
        (f"{DECIDED}; ncc_e=n~ad_storage", EVENT_ID, {"metaPixelId": ""}),
    ],
)
def test_reports_no_event_otherwise(cookie: str, event_id: str, tenant: Json) -> None:
    assert browse_event_headers(visit(cookie, tenant, x_meta_event_id=event_id)) == {}


def test_reports_no_event_without_the_secret_that_proves_it(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CACHE_PURGE_TOKEN", "")
    get_settings.cache_clear()

    assert browse_event_headers(visit(CONSENTED, WITH_PIXEL, x_meta_event_id=EVENT_ID)) == {}


async def test_tells_django_of_a_viewed_product_as_the_visitor(shop: Shop) -> None:
    shop.configure(metaPixelId="123")
    shop.answer_the_banner()
    shop.keep("_fbp", "fb.1.1.1")
    shop.django.reply({"detail": "Accepted."})
    visitor = {
        "user-agent": "Visitor/1.0",
        "cf-connecting-ip": "203.0.113.7",
        "x-origin-verify": "edge",
        "x-meta-event-id": EVENT_ID,
    }

    response = await shop.post("/api/meta-capi/view-content", {"productId": 12}, headers=visitor)

    assert response.status_code == 200
    assert "shared-secret" not in str(response.headers) + response.text
    sent = shop.django.last
    assert (sent.path, sent.body) == ("/meta-capi/view-content", {"productId": 12})
    assert (
        sent.headers.items()
        >= {
            "x-internal-token": "shared-secret",
            "x-consent-ads": "granted",
            "x-meta-event-id": EVENT_ID,
            "x-meta-fbp": "fb.1.1.1",
            "x-real-ip": "203.0.113.7",
            "x-origin-verify": "edge",
            "user-agent": "Visitor/1.0",
            "x-forwarded-host": "shop.test",
        }.items()
    )


async def test_tells_django_of_no_view_without_consent_or_product(shop: Shop) -> None:
    shop.configure(metaPixelId="123")
    shop.answer_the_banner("n")
    event = {"x-meta-event-id": EVENT_ID}

    assert (await shop.post("/api/meta-capi/view-content", {"productId": 12}, headers=event)).status_code == 204
    shop.answer_the_banner()
    refused = await shop.post("/api/meta-capi/view-content", {"productId": "twelve"}, headers=event)
    assert refused.status_code == 400
    assert shop.django.requests == []


# --- the invitation ---


def test_sends_the_invitation_the_browser_keeps() -> None:
    ctx = visit("referral-code=AB12CD34EF")

    assert referral_code_of(ctx) == "AB12CD34EF"
    assert referral_headers(ctx) == {"X-Referral-Code": "AB12CD34EF"}


@pytest.mark.parametrize("cookie", ["", "referral-code=a%0d%0aX-Evil%3a1", f"referral-code={'A' * 21}"])
def test_sends_no_invitation_that_is_none(cookie: str) -> None:
    assert referral_headers(visit(cookie)) == {}


def test_forgets_an_invitation_only_where_one_is_kept() -> None:
    kept, none = visit("referral-code=AB12CD34EF"), visit()

    forget_referral_code(kept)
    forget_referral_code(none)

    [dropped] = kept.response_cookies()
    assert dropped.startswith("referral-code=; Max-Age=0; Path=/")
    assert none.response_cookies() == []
