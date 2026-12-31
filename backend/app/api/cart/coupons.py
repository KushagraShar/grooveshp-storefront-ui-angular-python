"""Coupon codes on the cart.

Every call names the cart as the other cart routes do, so a guest's cart keeps its identity.
"""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_headers
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.django import (
    ApplyCartCouponBody,
    ApplyCartCouponResponse,
    ListCartCouponsResponse,
    RemoveCartCouponResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/cart")


@router.get("/coupons")
async def list_coupons(ctx: Ctx) -> Any:
    """The coupons the shopper may use on the current cart, each judged already.

    Never cached: every field but the offer's copy depends on the cart and on who is signed in (a personal coupon is
    listed too), so a shared entry would hand one customer another's.
    """
    require_store_feature(ctx, "cart", "promotions")
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/coupons",
        headers=await get_cart_headers(ctx),
    )
    return parse_data_as(response, ListCartCouponsResponse)


@router.post("/coupon")
async def apply_coupon(ctx: Ctx) -> Any:
    """Put a code on the cart and answer with the cart.

    A refusal is Django's 400 with a machine-readable `reason`, passed on as written so the widget can say why.
    """
    require_store_feature(ctx, "cart", "promotions")
    body = await validated_body(ctx, ApplyCartCouponBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/coupon",
        method="POST",
        headers=await get_cart_headers(ctx),
        body=body,
    )
    return parse_data_as(response, ApplyCartCouponResponse)


@router.delete("/coupon")
async def remove_coupon(ctx: Ctx) -> Any:
    require_store_feature(ctx, "cart", "promotions")
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/coupon",
        method="DELETE",
        headers=await get_cart_headers(ctx),
    )
    return parse_data_as(response, RemoveCartCouponResponse)
