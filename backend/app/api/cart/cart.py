"""The visitor's cart: read, emptied, claimed and quoted."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import (
    create_headers,
    get_all_auth_access_token,
    read_user_session,
    require_all_auth_access_token,
    require_user_session,
)
from app.core.backend_fetch import backend_fetch
from app.core.cart_claim import claim_cart
from app.core.cart_session import clear_cart_session, get_cart_headers, get_cart_session, handle_cart_response
from app.core.context import Ctx, RequestContext
from app.core.django_limits import COURIER_READ_LIMIT_MS
from app.core.error import FetchError
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.cart import CartClaimBody
from app.schemas.django import CreateCartAgentTokenResponse, QuoteCartBody, QuoteCartResponse, RetrieveCartResponse
from app.settings import get_settings

router = APIRouter(prefix="/api/cart")


def _report_load(ctx: RequestContext, load: dict[str, Any]) -> None:
    """What a cart load did, on the request's wide event: booleans only, never a token.

    A signed-in shopper who ends up with no cart, or with a guest's, is the anomaly worth keeping: the storefront then
    shows an empty cart while their real one waits in Django.
    """
    ctx.log.set(cart=load)
    if load["signedIn"] and (load["outcome"] != "loaded" or load.get("owner") == "guest"):
        ctx.log.set_level("warn")


@router.get("")
async def get_cart(ctx: Ctx) -> Any:
    """The visitor's cart; nothing says one thing: a visitor who is not signed in and holds no cart.

    A signed-in shopper always has one in Django, so a sign-in it takes no more, or one that lost its token, is a 401
    and never "no cart", nor the guest's cart its cookie may name.
    """
    cart_id = (await get_cart_session(ctx)).get("cartId")
    signed_in = bool((await read_user_session(ctx)).get("user"))
    identity: dict[str, Any] = {"id": cart_id, "signedIn": signed_in, "accessToken": False, "cartId": bool(cart_id)}
    try:
        identity["accessToken"] = bool(await get_all_auth_access_token(ctx))
        if not cart_id and not identity["accessToken"]:
            _report_load(ctx, {**identity, "outcome": "no-identity"})
            return None

        # Here, not first: a visitor with no cart is answered above, which asks Django nothing.
        require_store_feature(ctx, "cart")
        response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/cart", headers=await get_cart_headers(ctx))
        cart = parse_data_as(response, RetrieveCartResponse)
        await handle_cart_response(ctx, cart)
    except Exception as error:
        if signed_in and not identity["accessToken"]:
            _report_load(ctx, {**identity, "outcome": "no-identity"})
        elif isinstance(error, FetchError) and error.status == 401:
            _report_load(ctx, {**identity, "outcome": "auth-rejected"})
        raise
    loaded = {"id": cart["uuid"], "owner": "user" if cart.get("user") else "guest", "lines": len(cart["items"])}
    _report_load(ctx, {**identity, **loaded, "outcome": "loaded"})
    return cart


@router.delete("")
async def empty_cart(ctx: Ctx) -> None:
    """Empty the visitor's cart.

    Django deletes the cart itself, so the cart session forgets its id afterwards: the next cart request starts a
    fresh one instead of addressing one that is gone. A visitor with neither a cart nor an account has nothing to
    empty.
    """
    require_store_feature(ctx, "cart")
    cart_id = (await get_cart_session(ctx)).get("cartId")
    access_token = await get_all_auth_access_token(ctx)
    if not cart_id and not access_token:
        return
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart",
        method="DELETE",
        headers=await get_cart_headers(ctx),
    )
    await clear_cart_session(ctx)


@router.post("/clear-session")
async def clear_session(ctx: Ctx) -> dict[str, bool]:
    """Forget the cart cookie, after an order and on a sign-out.

    No sign-in is asked for: a guest has a cookie to clear too, and asking once broke the guest checkout's success page
    and left its cart pointing at a paid one. The cookie is all this touches.
    """
    await clear_cart_session(ctx)
    return {"success": True}


@router.post("/claim")
async def claim(ctx: Ctx) -> Any:
    """Adopt the cart the shopping assistant created for a browser that had none."""
    require_store_feature(ctx, "cart")
    body = await validated_body(ctx, CartClaimBody)
    return (await claim_cart(ctx, body["uuid"]))["cart"]


@router.post("/agent-token")
async def create_agent_token(ctx: Ctx) -> Any:
    """Mint the cart token the shopping assistant acts on the signed-in shopper's own cart with.

    The chat goes to the agent gateway straight from the browser, which holds no token of the shopper's: this trades
    the session's one for a short-lived token that reaches only the cart. Per shopper, so never cached; only the token
    and its lifetime leave here.
    """
    require_store_feature(ctx, "cart")
    await require_user_session(ctx)
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/agent-token",
        method="POST",
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, CreateCartAgentTokenResponse)


@router.post("/quote")
async def quote_cart(ctx: Ctx) -> Any:
    """What checkout charges for the session's cart with the shopper's choices so far.

    Django computes it as it does an order and a payment intent. `expectedTotal` goes back with the order, which Django
    then creates only at that total, and `cartDigest` as `expectedCartDigest`, which it then creates only of that cart.
    The cart is named as order creation names it, never by a cart token: a token's quote is the cart owner's price.
    """
    require_store_feature(ctx, "cart")
    # Every choice is optional, the body itself too: an empty request quotes the cart alone.
    body = await validated_body(ctx, QuoteCartBody | None)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/quote",
        method="POST",
        headers=await get_cart_headers(ctx),
        body=body,
        timeout=COURIER_READ_LIMIT_MS,
    )
    return parse_data_as(response, QuoteCartResponse)
