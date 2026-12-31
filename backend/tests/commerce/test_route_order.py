"""An address of fixed words is never read as an id: `/api/products/search` is no product."""

import pytest

from tests.commerce.shop import Shop


@pytest.mark.parametrize(
    ("url", "path"),
    [
        ("/api/orders/my-orders", "/order/my_orders"),
        ("/api/products/favourites", "/product/favourite"),
        ("/api/products/reviews", "/product/review"),
        ("/api/products/search?query=a", "/search/product"),
        ("/api/products/brands/all", "/product/brand/all"),
        ("/api/products/categories/all", "/product/category/all"),
        ("/api/products/attributes/values", "/product/attribute/value"),
    ],
)
async def test_a_fixed_address_reaches_its_own_route(shop: Shop, url: str, path: str) -> None:
    shop.sign_in()
    shop.django.reply({"detail": "x"}, 404)

    await shop.get(url)

    assert shop.django.last.path == path
