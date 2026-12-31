"""The stock held for a cart while its shopper checks out."""

from typing import Any

from fastapi import APIRouter
from starlette.responses import JSONResponse

from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_headers
from app.core.context import Ctx
from app.core.error import FetchError
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.cart import ReleaseReservationsBody
from app.schemas.django import ReleaseCartReservationsResponse, ReserveCartStockResponse
from app.settings import get_settings

router = APIRouter(prefix="/api/cart")


@router.post("/reserve-stock")
async def reserve_stock(ctx: Ctx) -> Any:
    """Hold every line of the cart for 15 minutes, so that nobody else buys it while the shopper pays.

    A 409 names the lines that could not be held; the client turns it into an alert per line.
    """
    require_store_feature(ctx, "cart")
    ctx.log.set(cart={"reservation": True})
    try:
        response = await backend_fetch(ctx)(
            f"{get_settings().api_base_url}/cart/reserve-stock",
            method="POST",
            headers=await get_cart_headers(ctx),
        )
    except FetchError as error:
        if error.status != 409:
            raise
        refusal = error.data if isinstance(error.data, dict) else {}
        ctx.log.warn(action="checkout:reserveStock:insufficientStock", detail=refusal.get("detail"))
        body = {
            "code": "insufficient_stock",
            "detail": refusal.get("detail"),
            "failedItems": refusal.get("failed_items", refusal.get("failedItems")),
        }
        return JSONResponse({name: value for name, value in body.items() if value is not None}, status_code=409)
    return parse_data_as(response, ReserveCartStockResponse)


@router.post("/release-reservations")
async def release_reservations(ctx: Ctx) -> Any:
    """Give the held stock back: the shopper left the checkout, cancelled, or the payment failed."""
    require_store_feature(ctx, "cart")
    body = await validated_body(ctx, ReleaseReservationsBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/release-reservations",
        method="POST",
        body=body,
        headers=await get_cart_headers(ctx),
    )
    return parse_data_as(response, ReleaseCartReservationsResponse)
