"""Placing an order."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_headers
from app.core.client_identity import client_identity_headers
from app.core.context import Ctx, RequestContext
from app.core.error import FetchError, forward_upstream_documented_error
from app.core.idempotency_key import idempotency_key_headers
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.django import CreateOrderBody, CreateOrderResponse
from app.schemas.orders import PickupPointCheckUnavailable
from app.settings import get_settings

router = APIRouter(prefix="/api/orders")


def _meta_of_visitor(ctx: RequestContext) -> dict[str, str]:
    """What Meta matches the order's event by, read from the request and never believed from the browser's body.

    The real address is Cloudflare's `CF-Connecting-IP`; without the edge it falls back to the forwarded or socket
    address, so local development works. Meta's matching is its only reader, so a forged one spoils only the forger's
    own attribution. The pixel's cookies go as it wrote them, which is what Meta wants.
    """
    facts = {
        "fbp": ctx.cookie("_fbp"),
        "fbc": ctx.cookie("_fbc"),
        "client_user_agent": ctx.header("user-agent"),
        "client_ip_address": ctx.header("cf-connecting-ip") or ctx.header("true-client-ip") or ctx.client_ip,
    }
    return {name: value for name, value in facts.items() if value}


@router.post("")
async def create_order(ctx: Ctx) -> Any:
    """Create the order of the visitor's cart.

    A guest may order too: Django knows them by the cart the headers name, and a signed-in shopper by the token there.
    The attempt's idempotency key makes a retried submit answer with the first order instead of creating a second.
    """
    require_store_feature(ctx, "cart")
    try:
        ctx.log.set(order={"created": False})
        body = await validated_body(ctx, CreateOrderBody)
        idempotency_headers = idempotency_key_headers(ctx)
        cart_headers = await get_cart_headers(ctx)
        # The browser sends the event ids and the consent on `meta`; what only this server knows is merged in.
        meta = {**(body.get("meta") or {}), **_meta_of_visitor(ctx)}
        response = await backend_fetch(ctx)(
            f"{get_settings().api_base_url}/order",
            method="POST",
            body={**body, "meta": meta} if meta else body,
            # The shopper's identity, not this server's: Django's order attribution reads the User-Agent.
            headers={**cart_headers, **client_identity_headers(ctx), **idempotency_headers},
        )
        order = parse_data_as(response, CreateOrderResponse)
    except FetchError as error:
        # When Django says when to order again (`payment_in_progress`), the checkout offers its retry only then.
        if retry_after := error.headers.get("retry-after"):
            ctx.response_headers["Retry-After"] = retry_after
        return await forward_upstream_documented_error(ctx, error, PickupPointCheckUnavailable)
    ctx.log.set(order={"created": True})
    return order
