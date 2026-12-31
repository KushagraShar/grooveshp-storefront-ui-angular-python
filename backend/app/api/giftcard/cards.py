"""Gift cards: a balance, the shopper's own, and buying one."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import get_all_auth_access_token, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.cart_session import get_cart_identity_headers
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.payment_language import remember_payment_language
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body, validated_query
from app.schemas.django import (
    CheckGiftCardResponse,
    GiftCardPurchaseStatusResponse,
    ListMyGiftCardsResponse,
    PurchaseGiftCardBody,
    PurchaseGiftCardResponse,
)
from app.schemas.giftcard import GiftCardCheckBody, PurchaseStatusQuery
from app.settings import get_settings

router = APIRouter(prefix="/api/giftcard")


@router.post("/check")
async def check_card(ctx: Ctx) -> Any:
    """What is left on a card.

    The code IS the secret, so Django throttles this tightly and its 400 and 429 bodies go on as written. The checkout
    asks something else (`forCart`): what the card can pay for the visitor's cart. That request names the cart, and
    what the cart's own unpaid order holds of the card then counts as available, as it does for the checkout that
    would replace that order.
    """
    require_store_feature(ctx, "giftCards")
    body = await validated_body(ctx, GiftCardCheckBody)
    for_cart = body.pop("forCart")
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/giftcard/check",
        method="POST",
        body=body,
        headers=await get_cart_identity_headers(ctx) if for_cart else None,
    )
    return parse_data_as(response, CheckGiftCardResponse)


@router.get("/mine")
async def list_my_cards(ctx: Ctx) -> Any:
    """The gift cards linked to the signed-in account."""
    require_store_feature(ctx, "giftCards")
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/giftcard/mine", headers=bearer(access_token))
    return parse_data_as(response, ListMyGiftCardsResponse)


@router.post("/purchase")
async def purchase_card(ctx: Ctx) -> Any:
    """Buy a card: Django keeps the purchase and starts the payment with the provider asked for.

    Stripe answers with a client secret, Viva with an address to go to. The card itself is made by the payment's
    webhook, never here.
    """
    require_store_feature(ctx, "giftCards")
    access_token = await get_all_auth_access_token(ctx)
    body = await validated_body(ctx, PurchaseGiftCardBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/giftcard/purchase",
        method="POST",
        headers=bearer(access_token) if access_token else None,
        body=body,
    )
    purchase = parse_data_as(response, PurchaseGiftCardResponse)
    remember_payment_language(ctx, purchase["provider"])
    return purchase


@router.get("/purchase-status")
async def get_purchase_status(ctx: Ctx) -> Any:
    """How a purchase stands while the provider's webhook races the browser back. Its uuid is unguessable."""
    query = await validated_query(ctx, PurchaseStatusQuery)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/giftcard/purchase-status", query=query)
    return parse_data_as(response, GiftCardPurchaseStatusResponse)
