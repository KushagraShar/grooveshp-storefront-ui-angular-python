"""A guest may ask these routes too, so Django answers a request without a token as a guest's.

One of a signed-in shopper whose session lost its token must not reach it: it would get a guest's empty cart, or order
as a guest.
"""

from typing import Any

import pytest

from tests.commerce.samples import UUID
from tests.commerce.shop import Shop
from tests.commerce.test_orders import ORDER_REQUEST

ROUTES: dict[str, tuple[str, str, Any]] = {
    "reading the cart": ("GET", "/api/cart", None),
    "emptying it": ("DELETE", "/api/cart", None),
    "adding to it": ("POST", "/api/cart/items", {"product": 1, "quantity": 1}),
    "changing a line": ("PUT", "/api/cart/items/1", {"quantity": 2}),
    "removing a line": ("DELETE", "/api/cart/items/1", None),
    "its coupons": ("GET", "/api/cart/coupons", None),
    "a coupon": ("POST", "/api/cart/coupon", {"code": "TEN"}),
    "a coupon removed": ("DELETE", "/api/cart/coupon", None),
    "a cart claimed": ("POST", "/api/cart/claim", {"uuid": UUID}),
    "a reminder asked for": ("POST", "/api/cart/checkout-reminder", {"email": "maria@example.com", "consent": True}),
    "a reminder taken back": ("DELETE", "/api/cart/checkout-reminder", None),
    "the quote": ("POST", "/api/cart/quote", {}),
    "stock held": ("POST", "/api/cart/reserve-stock", None),
    "stock let go": ("POST", "/api/cart/release-reservations", {"reservationIds": [1]}),
    "what shipping it costs": ("GET", "/api/shipping/cart", None),
    "its delivery options": ("GET", "/api/shipping/options?countryCode=GR&orderValueAmount=10", None),
    "a product alert": ("POST", "/api/products/alerts", {}),
    "a gift card": ("POST", "/api/giftcard/purchase", {}),
    "what a gift card pays of the cart": ("POST", "/api/giftcard/check", {"code": "GIFT", "forCart": True}),
    "placing the order": ("POST", "/api/orders", ORDER_REQUEST),
    "an order": ("GET", f"/api/orders/uuid/{UUID}", None),
    "its cancellation": ("POST", "/api/orders/1/cancel", {}),
    "its payment page": ("POST", "/api/orders/1/create-checkout-session", {}),
    "its invoice": ("GET", "/api/orders/1/invoice", None),
    "its specimen receipt": ("GET", "/api/orders/1/specimen", None),
}


@pytest.mark.parametrize("cart", [None, UUID])
@pytest.mark.parametrize("what", ROUTES)
async def test_a_session_that_lost_its_token_is_a_401(shop: Shop, what: str, cart: str | None) -> None:
    method, url, body = ROUTES[what]
    shop.sign_in(access_token=None)
    if cart:
        shop.keep_cart(cart)

    response = await shop.ask(method, url, body=body)

    assert response.status_code == 401
    assert shop.django.requests == []
