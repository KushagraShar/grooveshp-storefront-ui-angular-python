"""The calls to Django that are neither a page's read nor a plain write have a time of their own.

In some of them Django settles a payment or asks a courier before it answers, which a read's time would cut off.
"""

from typing import Any

import httpx
import pytest

from app.core.backend_fetch import BackendClient
from app.core.django_limits import COUNT_LIMIT_MS, COURIER_READ_LIMIT_MS, FILE_READ_LIMIT_MS, WRITE_LIMIT_MS
from tests.commerce.samples import UUID
from tests.commerce.shop import Shop

CLICK = {"queryId": UUID, "resultId": "1", "resultType": "product", "position": 1}


@pytest.mark.parametrize(
    ("method", "url", "body", "limit"),
    [
        ("GET", "/checkout/viva-return?s=1234567890123456", None, WRITE_LIMIT_MS),
        ("POST", "/api/cart/quote", {}, COURIER_READ_LIMIT_MS),
        ("GET", "/api/shipping/options?countryCode=GR&orderValueAmount=10", None, COURIER_READ_LIMIT_MS),
        ("GET", "/api/shipping/cart", None, COURIER_READ_LIMIT_MS),
        ("GET", "/api/shipping/product/1", None, COURIER_READ_LIMIT_MS),
        ("GET", "/api/orders/1/shipment-label", None, COURIER_READ_LIMIT_MS),
        ("GET", "/api/orders/1/specimen", None, FILE_READ_LIMIT_MS),
        ("POST", "/api/products/1/update-view-count", None, COUNT_LIMIT_MS),
        ("POST", "/api/blog/posts/1/update-view-count", None, COUNT_LIMIT_MS),
        ("POST", "/api/meta-capi/view-content", {"productId": 12}, COUNT_LIMIT_MS),
        ("POST", "/api/search/click", CLICK, COUNT_LIMIT_MS),
    ],
)
async def test_has_its_own_time(
    shop: Shop, monkeypatch: pytest.MonkeyPatch, method: str, url: str, body: Any, limit: int
) -> None:
    limits: list[float | None] = []
    raw = BackendClient.raw

    async def remember(
        self: BackendClient,
        url: str,
        method: str = "GET",
        query: Any = None,
        body: Any = None,
        headers: Any = None,
        timeout: float | None = None,  # noqa: ASYNC109 - the signature of what it stands in for
        **more: Any,
    ) -> httpx.Response:
        if not url.endswith("/tenant/resolve"):
            limits.append(timeout)
        return await raw(self, url, method, query, body, headers, timeout, **more)

    monkeypatch.setattr(BackendClient, "raw", remember)
    shop.configure(metaPixelId="123")
    shop.answer_the_banner()
    shop.sign_in()
    shop.django.reply({"detail": "x"}, 404)

    await shop.ask(method, url, body=body, headers={"x-meta-event-id": UUID})

    assert shop.django.requests
    assert limits == [limit]
