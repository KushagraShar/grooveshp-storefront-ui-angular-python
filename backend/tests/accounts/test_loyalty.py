"""The points programme and the wholesale prices: asked as the shopper, except the ladder that is the same for all."""

from typing import Any

import pytest

from tests.accounts.conftest import Browser, FakeDjango, body_of, refusal, url_of
from tests.accounts.fixtures import (
    Json,
    make_business_profile,
    make_loyalty_summary,
    make_product_points,
    make_reading_streak,
    make_tier,
)

UPSTREAM = "http://backend.test/api/v1"
REFERRAL = {
    "code": "AB12CD34EF",
    "shareUrl": "https://shop.test/account/signup?ref=AB12CD34EF",
    "rewardedFriends": 2,
    "pointsEarned": 200,
}


async def test_answers_a_guest_with_the_stores_ladder_and_keeps_it(django: FakeDjango, browser: Browser) -> None:
    django.reply([make_tier()])

    first = await browser.get("/api/loyalty/tiers")
    await browser.sign_in()
    second = await browser.get("/api/loyalty/tiers")

    assert first.status_code == 200
    assert first.json() == second.json() == [make_tier()]
    assert first.headers["cache-control"] == "s-maxage=300, stale-while-revalidate=600"
    assert len(django.requests) == 1
    assert url_of(django.last) == f"{UPSTREAM}/loyalty/tiers"
    assert django.last.headers["x-forwarded-host"] == "shop.test"
    assert "authorization" not in django.last.headers


@pytest.mark.parametrize(
    ("method", "path", "body", "answer"),
    [
        ("GET", "summary", None, make_loyalty_summary()),
        ("GET", "referral", None, REFERRAL),
        ("GET", "product/7/points", None, make_product_points(7)),
        ("POST", "streak/read", None, make_reading_streak(days=4, readToday=True)),
        ("PUT", "streak/badge", {"showBadge": True}, make_reading_streak(showBadge=True)),
    ],
)
async def test_asks_django_as_the_shopper(
    django: FakeDjango, browser: Browser, method: str, path: str, body: Json | None, answer: Json
) -> None:
    await browser.sign_in()
    django.reply(answer)

    response = await browser.ask(method, f"/api/loyalty/{path}", body)

    assert response.status_code == 200
    assert response.json() == answer
    assert (django.last.method, url_of(django.last)) == (method, f"{UPSTREAM}/loyalty/{path}")
    assert django.last.headers["authorization"] == "Bearer knox-1"
    if body is not None:
        assert body_of(django.last) == body


async def test_asks_for_the_points_of_a_whole_cart_at_once(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    points = [make_product_points(7), make_product_points(9, potentialPoints=3)]
    django.reply(points)

    response = await browser.get("/api/loyalty/product/points?productIds=7,9")

    assert response.json() == points
    assert len(django.requests) == 1
    assert dict(django.last.url.params) == {"productIds": "7,9"}


async def test_tells_a_guest_the_points_of_a_product(django: FakeDjango, browser: Browser) -> None:
    django.reply(make_product_points(7))

    response = await browser.get("/api/loyalty/product/7/points")

    assert response.status_code == 200
    assert "authorization" not in django.last.headers


@pytest.mark.parametrize(
    ("path", "status", "refused"),
    [
        ("product/points?productIds=0", 400, {"detail": "Give positive ids.", "code": "invalid_product_ids"}),
        ("referral", 404, {"detail": "off", "code": "referral_off"}),
    ],
)
async def test_passes_djangos_refusal_on(
    django: FakeDjango, browser: Browser, path: str, status: int, refused: Json
) -> None:
    await browser.sign_in()
    django.reply(refusal(status, refused))

    response = await browser.get(f"/api/loyalty/{path}")

    assert response.status_code == status
    assert response.json() == refused


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "product/points", None),
        ("PUT", "streak/badge", {}),
        ("PUT", "streak/badge", {"showBadge": "yes"}),
    ],
)
async def test_refuses_a_malformed_request_without_asking_django(
    django: FakeDjango, browser: Browser, method: str, path: str, body: Any
) -> None:
    await browser.sign_in()

    assert (await browser.ask(method, f"/api/loyalty/{path}", body)).status_code == 400
    assert django.requests == []


async def test_reads_and_submits_the_business_profile_as_the_shopper(django: FakeDjango, browser: Browser) -> None:
    await browser.sign_in()
    django.reply(make_business_profile())
    submitted = {
        "companyName": "Groove Office ΙΚΕ",
        "vatId": "EL801234567",
        "taxOffice": "Δ΄ Θεσσαλονίκης",
        "activity": "Λιανικό εμπόριο",
        "billingStreet": "Τσιμισκή",
        "billingStreetNumber": "100",
        "billingCity": "Θεσσαλονίκη",
        "billingZipcode": "54622",
    }

    read = await browser.get("/api/b2b/profile")
    written = await browser.ask("PUT", "/api/b2b/profile", submitted)

    assert read.json() == written.json() == make_business_profile()
    assert [request.method for request in django.requests] == ["GET", "PUT"]
    assert {url_of(request) for request in django.requests} == {f"{UPSTREAM}/b2b/profile"}
    assert body_of(django.last) == submitted
    assert django.last.headers["authorization"] == "Bearer knox-1"
    assert "x-session-token" not in django.last.headers
