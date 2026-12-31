"""The cart, its coupons and its price."""

from fastapi import APIRouter

from ..context import Body, Caller, Visitor
from ..domain.cart import Cart
from ..http import Row

router = APIRouter(prefix="/cart")


def _cart(caller: Visitor) -> Cart:
    return caller.state.carts.of(caller.user, caller.cart_id)


def _view(caller: Visitor, cart: Cart | None = None) -> Row:
    return caller.state.carts.view(cart or _cart(caller), caller.locale)


@router.get("")
async def cart(caller: Caller):
    return _view(caller)


@router.delete("", status_code=204)
async def empty_cart(caller: Caller):
    cart = _cart(caller)
    cart.lines, cart.coupons = [], []


@router.post("/item", status_code=201)
async def add_item(body: Body, caller: Caller):
    cart, carts = _cart(caller), caller.state.carts
    line = carts.add(cart, body["product"], body.get("quantity", 1))
    return {**carts.item(cart, line, caller.locale), "cart": _view(caller, cart)}


@router.put("/item/{number}")
@router.patch("/item/{number}")
async def change_item(number: int, body: Body, caller: Caller):
    cart, carts = _cart(caller), caller.state.carts
    line = carts.change(cart, number, body.get("quantity", 1))
    return {**carts.item(cart, line, caller.locale), "cart": _view(caller, cart)}


@router.delete("/item/{number}", status_code=204)
async def remove_item(number: int, caller: Caller):
    cart = _cart(caller)
    cart.lines.remove(caller.state.carts.line(cart, number))


@router.post("/claim")
async def claim_cart(body: Body, caller: Caller):
    cart, merged = caller.state.carts.claim(caller.signed_in(), body["uuid"])
    return {"cart": _view(caller, cart), "merged": merged}


@router.post("/coupon")
async def apply_coupon(body: Body, caller: Caller):
    cart = _cart(caller)
    caller.state.carts.apply_coupon(cart, body["code"])
    return _view(caller, cart)


@router.delete("/coupon")
async def remove_coupon(body: Body, caller: Caller):
    """Takes one code off the cart, or all of them when none is named."""
    cart = _cart(caller)
    code = body.get("code")
    cart.coupons = [other for other in cart.coupons if code and other != code.upper()]
    return _view(caller, cart)


@router.get("/coupons")
async def coupons(caller: Caller):
    return caller.state.carts.offered_coupons(_cart(caller), caller.locale)


@router.post("/quote")
async def quote(body: Body, caller: Caller):
    return caller.state.carts.quote(_cart(caller), body, caller.locale)


@router.post("/reserve-stock")
async def reserve_stock(caller: Caller):
    """Holds the cart's lines for the checkout. The mock promises it and sets nothing aside."""
    carts, cart = caller.state.carts, _cart(caller)
    first = carts.reservations + 1
    carts.reservations += len(cart.lines)
    return {"reservationIds": list(range(first, carts.reservations + 1)), "message": "Stock reserved."}


@router.post("/release-reservations")
async def release_reservations(body: Body):
    return {"message": "Reservations released.", "releasedCount": len(body.get("reservationIds", []))}


@router.post("/agent-token")
async def agent_token(caller: Caller):
    return {"token": f"agent-{_cart(caller).id}", "expiresIn": 3600}


@router.post("/checkout-reminder", status_code=204)
async def ask_for_reminder(caller: Caller):
    _cart(caller).reminder = True


@router.delete("/checkout-reminder", status_code=204)
async def drop_reminder(caller: Caller):
    _cart(caller).reminder = False
