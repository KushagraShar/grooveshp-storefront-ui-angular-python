"""A surface's suggestions: for no product, for a basket of them, or for one."""

import pytest

from tests.commerce.shop import Shop
from tests.commerce.test_cached_routes import key_of

SUGGESTIONS = {"surface": "empty_cart", "items": []}


@pytest.mark.parametrize(
    ("query", "forwarded"),
    [
        ("surface=empty_cart&limit=6", {"surface": "empty_cart", "limit": "6"}),
        # A product has its own route.
        ("surface=empty_cart&seed=4", {"surface": "empty_cart"}),
        # Sorted and without repeats, so one basket has one answer.
        ("surface=cart&limit=2&seeds=9,4,9,12", {"surface": "cart", "limit": "2", "seeds": "4,9,12"}),
    ],
)
async def test_asks_django_for_the_surface(shop: Shop, query: str, forwarded: dict[str, str]) -> None:
    shop.django.reply(SUGGESTIONS)

    response = await shop.get(f"/api/recommendations?{query}", headers={"x-forwarded-host": "evil.example"})

    assert response.json() == SUGGESTIONS
    assert (shop.django.last.path, shop.django.last.query) == ("/recommendations", forwarded)
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"


async def test_a_products_suggestions_are_seeded_with_it(shop: Shop) -> None:
    shop.django.reply(SUGGESTIONS)

    await shop.get("/api/products/42/recommendations?surface=pdp")

    assert shop.django.last.query == {"surface": "pdp", "seed": "42"}


@pytest.mark.parametrize("seeds", ["1,,2", "01,2", "1,a", "0", "-3", ",4", "4,"])
async def test_refuses_malformed_seeds(shop: Shop, seeds: str) -> None:
    assert (await shop.get(f"/api/recommendations?surface=cart&seeds={seeds}")).status_code == 400
    assert shop.django.requests == []


@pytest.mark.parametrize("url", ["/api/recommendations?surface=homepage", "/api/products/0/recommendations"])
async def test_refuses_what_is_no_surface_and_no_product(shop: Shop, url: str) -> None:
    assert (await shop.get(url)).status_code == 400
    assert shop.django.requests == []


async def test_passes_on_that_a_surface_needs_a_seed(shop: Shop) -> None:
    shop.django.reply({"seed": ["A seed product is required for this surface."]}, 400)

    assert (await shop.get("/api/recommendations?surface=pdp")).status_code == 400


async def test_answers_422_when_the_suggestions_drift(shop: Shop) -> None:
    shop.django.reply({"surface": "empty_cart"})

    assert (await shop.get("/api/recommendations?surface=empty_cart")).status_code == 422


async def test_a_basket_has_one_entry_in_whatever_order(shop: Shop) -> None:
    shop.django.reply(SUGGESTIONS)

    assert "recommendations" in (await key_of(shop, "/api/recommendations?surface=cart&seeds=4,9") or "")
    assert await key_of(shop, "/api/recommendations?surface=cart&seeds=9,4,4") is None
    # A malformed list is refused, and takes no real basket's entry.
    assert (await shop.get("/api/recommendations?surface=cart&seeds=4,,9")).status_code == 400
