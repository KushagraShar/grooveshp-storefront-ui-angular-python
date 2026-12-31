"""What shipping costs, and where a parcel can be picked up."""

import asyncio
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from app.schemas import django as schemas
from tests.commerce.samples import UUID, Json, page_of, sample
from tests.commerce.shop import Answer, Sent, Shop

OPTIONS = "/api/shipping/options?countryCode=GR&orderValueAmount=42.50&currency=EUR&weightGrams=1200"
OPTION = sample(schemas.ShippingOption)

# --- the visitor's cart ---


async def test_prices_the_visitors_own_cart(shop: Shop) -> None:
    estimate = {"estimate": {"countryCode": "GR", "price": 1.99, "currency": "EUR", "free": False}}
    shop.keep_cart(UUID)
    shop.django.reply(estimate)

    response = await shop.get("/api/shipping/cart", headers={"x-forwarded-host": "evil.example"})

    assert response.json() == estimate
    assert shop.django.last.path == "/shipping/cart"
    assert shop.django.last.headers["x-cart-id"] == UUID
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"

    shop.django.reply({"estimate": {**estimate["estimate"], "price": "cheap"}})
    assert (await shop.get("/api/shipping/cart")).status_code == 422


# --- the options ---


async def test_quotes_the_options_of_the_cart_and_its_region(shop: Shop) -> None:
    shop.django.reply([OPTION])

    response = await shop.get(f"{OPTIONS}&regionId=GR-M")

    assert response.json() == [OPTION]
    assert shop.django.last.path == "/shipping/options"
    assert shop.django.last.query == {
        "countryCode": "GR",
        "orderValueAmount": "42.50",
        "currency": "EUR",
        "weightGrams": "1200",
        "regionId": "GR-M",
    }
    assert "x-cart-id" not in shop.django.last.headers
    assert "authorization" not in shop.django.last.headers


async def test_a_quote_that_names_a_cart_is_that_carts_alone(shop: Shop) -> None:
    """Django also says whether the cart fits a parcel, so nobody else may be answered with it."""
    shop.django.reply([])
    await shop.get(OPTIONS)
    await shop.get(OPTIONS)
    assert len(shop.django.requests) == 1

    shop.keep_cart(UUID)
    for _ in range(2):
        await shop.get(OPTIONS)
        assert shop.django.last.headers["x-cart-id"] == UUID
    assert len(shop.django.requests) == 3

    shop.sign_in()
    await shop.get(OPTIONS)
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"
    assert len(shop.django.requests) == 4


async def test_quotes_nothing_without_a_country(shop: Shop) -> None:
    assert (await shop.get("/api/shipping/options?weightGrams=1200")).status_code == 400
    assert shop.django.requests == []


@pytest.mark.parametrize(
    ("url", "drifted"),
    [
        (OPTIONS, [{**OPTION, "price": "free"}]),
        ("/api/shipping/free-shipping-info?countryCode=GR&currency=EUR", {"minThreshold": "free"}),
        ("/api/shipping/policy", [{"countryCode": "GR"}]),
        ("/api/shipping/product/2", {"estimate": {"countryCode": "GR"}}),
    ],
)
async def test_answers_422_when_a_price_drifts_from_the_contract(shop: Shop, url: str, drifted: Any) -> None:
    shop.django.reply(drifted)

    assert (await shop.get(url)).status_code == 422
    assert shop.logged("validation:response")


async def test_asks_for_the_thresholds_of_a_country_and_currency(shop: Shop) -> None:
    thresholds = sample(schemas.GetFreeShippingInfoResponse)
    shop.django.reply(thresholds)

    response = await shop.get("/api/shipping/free-shipping-info?countryCode=GR&currency=EUR&utm_source=x")

    assert response.json() == thresholds
    assert shop.django.last.path == "/shipping/free-shipping-info"
    assert shop.django.last.query == {"countryCode": "GR", "currency": "EUR"}


# --- one product ---


async def test_prices_one_product(shop: Shop) -> None:
    shop.django.reply({"estimate": None})
    assert (await shop.get("/api/shipping/product/2")).json() == {"estimate": None}
    assert shop.django.last.path == "/shipping/product/2"

    shop.django.reply({"detail": "Not found."}, 404)
    assert (await shop.get("/api/shipping/product/3")).status_code == 404


@pytest.mark.parametrize(("seconds", "kept"), [(290, False), (400, True)])
async def test_keeps_no_delivery_date_that_stops_holding_sooner(shop: Shop, seconds: int, kept: bool) -> None:
    until = datetime.now(UTC) + timedelta(seconds=seconds)
    estimate = sample(
        schemas.ProductShippingEstimate,
        estimatedDelivery="2026-12-17",
        estimatedDeliveryValidUntil=until.isoformat(),
    )
    shop.django.reply({"estimate": estimate})

    response = await shop.get("/api/shipping/product/2")

    assert response.status_code == 200
    assert response.headers["cache-control"] == ("max-age=300" if kept else "no-store")


# --- the policy ---


def region(alpha: str) -> Json:
    return sample(schemas.Region, alpha=alpha, country=alpha[:2])


def policy_row(**overrides: Any) -> Json:
    row = {"countryCode": "GR", "kind": "home_delivery", "regionCodes": [], "excludedRegionCodes": [], **overrides}
    return sample(schemas.ShippingPolicyEntry, **row)


def regions_path(country: str) -> str:
    return f"/region/{country}/get_regions_by_country_alpha_2"


async def test_a_policy_without_regions_is_one_read(shop: Shop) -> None:
    row = policy_row()
    shop.django.reply([row])

    response = await shop.get("/api/shipping/policy")

    assert response.json() == [{**row, "regions": [], "excludedRegions": [], "homeReachesEveryRegion": False}]
    assert shop.django.paths == ["/shipping/policy"]


async def test_a_policy_names_the_regions_of_its_rows(shop: Shop) -> None:
    attica, crete, macedonia, famagusta = (region(alpha) for alpha in ("GR-I", "GR-M", "GR-B", "CY-04"))
    policy = [
        policy_row(kind="pickup_point"),
        policy_row(regionCodes=["GR-M", "GR-I"]),
        policy_row(excludedRegionCodes=["GR-M"]),
        policy_row(countryCode="CY", regionCodes=["CY-04"]),
    ]

    def answer(request: Sent) -> Answer:
        by_country = {regions_path("GR"): [attica, crete, macedonia], regions_path("CY"): [famagusta]}
        return by_country.get(request.path, policy)

    shop.django.reply(answer)

    rows = (await shop.get("/api/shipping/policy")).json()

    assert [row["regions"] for row in rows] == [[], [crete, attica], [], [famagusta]]
    assert [row["excludedRegions"] for row in rows] == [[], [], [crete], []]
    # A country is reached whole when its rows together name every region of it.
    assert [row["homeReachesEveryRegion"] for row in rows] == [False, False, False, True]
    # One read for each country, however many rows name it.
    assert sorted(shop.django.paths) == sorted(["/shipping/policy", regions_path("GR"), regions_path("CY")])


async def test_a_policy_whose_regions_cannot_be_named_is_not_answered(shop: Shop) -> None:
    """Nor kept, as if its rows covered the whole country."""

    def answer(request: Sent) -> Answer:
        if request.path == regions_path("GR"):
            return httpx.Response(503, json={"detail": "down"})
        return [policy_row(regionCodes=["GR-I"])]

    shop.django.reply(answer)

    assert (await shop.get("/api/shipping/policy")).status_code == 503


# --- the pickup points ---


def station(number: int, **overrides: Any) -> Json:
    return sample(schemas.AcsStation, id=number, externalId=f"ACS-{number}", countryCode="GR", **overrides)


def locker(number: int, **overrides: Any) -> Json:
    return sample(schemas.BoxNowLocker, id=number, externalId=str(number), **overrides)


async def test_lists_a_carriers_stations_for_the_map(shop: Shop) -> None:
    first = station(1, name="One", shopKind=1, lat=None, lng="", branchCode="TH01", workingHours="Mon-Fri")
    second = station(2, lat="40.6401", lng="22.9444", branchCode="", workingHours="", maxWeightKg="20.5")
    shop.django.reply(page_of(first, second))

    [one, two] = (await shop.get("/api/shipping/lockers/acs")).json()

    assert (one["externalId"], one["name"], one["shopKind"]) == ("ACS-1", "One", 1)
    assert (one["branchCode"], one["workingHours"], one["lat"], one["lng"]) == ("TH01", "Mon-Fri", None, None)
    assert (two["branchCode"], two["workingHours"]) == (None, None)
    assert (two["lat"], two["lng"], two["maxWeightKg"]) == (40.6401, 22.9444, 20.5)
    assert set(one) == {
        "externalId",
        "branchCode",
        "shopKind",
        "name",
        "addressLine1",
        "city",
        "postalCode",
        "countryCode",
        "lat",
        "lng",
        "workingHours",
        "maxWeightKg",
    }


async def test_lists_lockers_by_their_public_title(shop: Shop) -> None:
    titled = locker(4, title="Χαλάνδρι ΟΠΑΠ Play", name="APM 4", note="Δίπλα στο περίπτερο", limitedAvailability=True)
    shop.django.reply(page_of(titled, locker(9, title="", name="APM 9", countryCode="CY")))

    response = await shop.get("/api/shipping/lockers/boxnow?country=gr&compartmentSize=2")

    [one, two] = response.json()
    assert (one["externalId"], one["name"]) == ("4", "Χαλάνδρι ΟΠΑΠ Play")
    assert (one["note"], one["limitedAvailability"]) == ("Δίπλα στο περίπτερο", True)
    assert (two["name"], two["countryCode"]) == ("APM 9", "CY")
    assert shop.django.last.path == "/shipping/boxnow/lockers"
    assert shop.django.last.query == {"page": "1", "pageSize": "100", "countryCode": "GR", "compartmentSize": "2"}


async def test_reads_the_catalogue_to_its_last_page(shop: Shop) -> None:
    """A fixed cap once left out a third of the 1,576 stations of ACS."""

    def answer(request: Sent) -> Json:
        page = int(request.query["page"])
        rows = [station((page - 1) * 100 + index) for index in range(100 if page < 16 else 76)]
        return page_of(*rows, page=page, total_pages=16)

    shop.django.reply(answer)

    response = await shop.get("/api/shipping/lockers/ACS?country=gr")

    assert len(response.json()) == 1576
    assert [request.query["page"] for request in shop.django.requests] == [str(page) for page in range(1, 17)]
    assert {request.query["countryCode"] for request in shop.django.requests} == {"GR"}


async def test_stops_at_the_first_page_that_is_not_full(shop: Shop) -> None:
    shop.django.reply(page_of(station(1), total_pages=999))

    assert len((await shop.get("/api/shipping/lockers/acs")).json()) == 1
    assert len(shop.django.requests) == 1


async def test_refuses_an_empty_catalogue_and_so_never_keeps_one(shop: Shop) -> None:
    shop.django.reply(page_of())
    assert (await shop.get("/api/shipping/lockers/acs")).status_code == 503
    assert (await shop.get("/api/shipping/lockers/boxnow")).status_code == 503

    # No locker with a compartment of that size: an answer, not an outage.
    response = await shop.get("/api/shipping/lockers/boxnow?compartmentSize=3")
    assert (response.status_code, response.json()) == (200, [])


@pytest.mark.parametrize(
    ("url", "status"),
    [
        ("/api/shipping/lockers/elta", 404),
        ("/api/shipping/lockers/acs?country=GRC", 400),
        ("/api/shipping/lockers/boxnow?compartmentSize=4", 400),
        ("/api/shipping/lockers/boxnow?compartmentSize=small", 400),
    ],
)
async def test_refuses_a_catalogue_there_is_not(shop: Shop, url: str, status: int) -> None:
    assert (await shop.get(url)).status_code == status
    assert shop.django.requests == []


async def test_keeps_a_catalogue_by_country_and_size_until_told_to_refresh(shop: Shop) -> None:
    shop.django.reply(page_of(locker(1)))

    async def asks(url: str) -> bool:
        before = len(shop.django.requests)
        await shop.get(f"/api/shipping/lockers/boxnow?{url}")
        return len(shop.django.requests) > before

    assert await asks("country=gr&compartmentSize=1")
    assert not await asks("country=GR&compartmentSize=1")
    assert await asks("country=CY&compartmentSize=1")
    assert await asks("country=GR&compartmentSize=3")
    assert not await asks("country=GR&compartmentSize=1&refresh=0")

    # Made anew behind the answer, which does not wait for it.
    refreshed = asyncio.Event()

    def answer(_: Sent) -> Json:
        refreshed.set()
        return page_of(locker(2))

    shop.django.reply(answer)
    await asks("country=GR&compartmentSize=1&refresh=1")
    await asyncio.wait_for(refreshed.wait(), 1)
