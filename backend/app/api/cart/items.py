"""The lines of the cart. A change answers with the cart it left behind, so it is one request and not two."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_headers, update_cart_session
from app.core.context import Ctx
from app.core.meta_capi import browse_event_headers
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body
from app.schemas.django import (
    CreateCartItemBody,
    CreateCartItemResponse,
    DestroyCartItemPath,
    UpdateCartItemBody,
    UpdateCartItemPath,
    UpdateCartItemResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/cart/items")


@router.post("")
async def add_item(ctx: Ctx) -> Any:
    require_store_feature(ctx, "cart")
    headers = await get_cart_headers(ctx)
    body = await validated_body(ctx, CreateCartItemBody)
    ctx.log.set(cart={"item": {"productId": body["product"], "quantity": body.get("quantity")}})
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/item",
        method="POST",
        headers={**headers, **browse_event_headers(ctx)},
        body=body,
    )
    added = parse_data_as(response, CreateCartItemResponse)
    if added.get("cartId"):
        await update_cart_session(ctx, added["cartId"])
    return added.get("cart")


@router.put("/{id}")
async def update_item(ctx: Ctx) -> Any:
    require_store_feature(ctx, "cart")
    headers = await get_cart_headers(ctx)
    body = await validated_body(ctx, UpdateCartItemBody)
    params = await router_params(ctx, UpdateCartItemPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/item/{params['id']}",
        method="PUT",
        headers={**headers, **browse_event_headers(ctx)},
        body=body,
    )
    return parse_data_as(response, UpdateCartItemResponse).get("cart")


@router.delete("/{id}")
async def remove_item(ctx: Ctx) -> dict[str, bool]:
    require_store_feature(ctx, "cart")
    headers = await get_cart_headers(ctx)
    params = await router_params(ctx, DestroyCartItemPath)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/item/{params['id']}",
        method="DELETE",
        headers=headers,
    )
    return {"success": True}
