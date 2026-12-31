"""Points, gift cards and wholesale."""

from fastapi import APIRouter, Request

from ..context import Body, Caller, Query
from ..http import Row, not_found, ordered, paginated

router = APIRouter()
REFERRAL_CODE = "DEMO{user:04d}"


def _without_user(row: Row) -> Row:
    return {name: value for name, value in row.items() if name != "user"}


@router.get("/loyalty/summary")
async def summary(caller: Caller):
    return caller.state.loyalty.summary(caller.signed_in())


@router.get("/loyalty/tiers")
async def tiers(caller: Caller):
    return caller.state.loyalty.tiers


@router.get("/loyalty/transactions")
async def transactions(request: Request, caller: Caller, params: Query):
    user = caller.signed_in()
    rows = [_without_user(row) for row in caller.state.loyalty.transactions if row["user"] == user]
    return paginated(request, ordered(rows, params.text("ordering"), "-createdAt"))


@router.get("/loyalty/referral")
async def referral(caller: Caller):
    code = REFERRAL_CODE.format(user=caller.signed_in())
    return {"code": code, "shareUrl": f"http://{caller.host}/?ref={code}", "rewardedFriends": 1, "pointsEarned": 100}


@router.get("/loyalty/product/points")
async def points_of_products(caller: Caller, params: Query):
    multiplier = caller.state.loyalty.multiplier(caller.user)
    catalogue = caller.state.catalogue
    return [
        _points(number, catalogue.product(number).final_price, multiplier) for number in params.ids("productIds") or []
    ]


@router.get("/loyalty/product/{number}/points")
async def points_of_product(number: int, caller: Caller):
    price = caller.state.catalogue.product(number).final_price
    return _points(number, price, caller.state.loyalty.multiplier(caller.user))


def _points(product: int, price: float, multiplier: float) -> Row:
    return {"productId": product, "potentialPoints": int(price * multiplier), "tierMultiplierApplied": multiplier > 1}


@router.post("/loyalty/streak/read")
async def read_today(caller: Caller):
    return caller.state.loyalty.read_today(caller.signed_in())


@router.put("/loyalty/streak/badge")
async def show_badge(body: Body, caller: Caller):
    user, loyalty = caller.signed_in(), caller.state.loyalty
    loyalty.streak(user)
    loyalty.streaks[user]["showBadge"] = body["showBadge"]
    return loyalty.streak(user)


# Gift cards


@router.post("/giftcard/check")
async def check_gift_card(body: Body, caller: Caller):
    return caller.state.loyalty.check(body["code"])


@router.get("/giftcard/mine")
async def my_gift_cards(request: Request, caller: Caller):
    user = caller.signed_in()
    return paginated(request, [_without_user(card) for card in caller.state.loyalty.gift_cards if card["user"] == user])


@router.post("/giftcard/purchase")
async def buy_gift_card(body: Body, request: Request, caller: Caller):
    """Opens the mock's payment page whichever provider is named: Stripe's own form needs its script and a key."""
    purchase = caller.state.loyalty.buy(body, caller.user)
    return {
        "purchaseUuid": purchase["uuid"],
        "provider": "viva_wallet",
        "checkoutUrl": f"{str(request.base_url).rstrip('/')}/pay/{purchase['uuid']}",
        "amount": float(body["amount"]),
        "currency": "EUR",
    }


@router.get("/giftcard/purchase-status")
async def gift_card_purchase_status(caller: Caller, params: Query):
    purchase = caller.state.loyalty.purchase(params.text("uuid") or "")
    return {"purchaseUuid": purchase["uuid"], "status": purchase["status"]}


@router.post("/giftcard/withdrawal/lookup")
async def look_up_gift_card_withdrawal(body: Body, caller: Caller):
    return caller.state.loyalty.withdrawal_offer(body)


@router.post("/giftcard/withdrawal", status_code=201)
async def withdraw_from_gift_card(body: Body, caller: Caller):
    return caller.state.loyalty.withdraw(body)


# Wholesale


@router.get("/b2b/prices")
async def wholesale_prices(caller: Caller, params: Query):
    user, carts = caller.signed_in(), caller.state.carts
    if not carts.is_wholesale(user):
        return []
    return [carts.wholesale_offer(number) for number in params.ids("ids") or []]


@router.get("/b2b/profile")
async def business_profile(caller: Caller):
    profile = caller.state.people.business.get(caller.signed_in())
    if profile is None:
        raise not_found()
    return profile


@router.put("/b2b/profile")
async def save_business_profile(body: Body, caller: Caller):
    return caller.state.people.save_business(caller.signed_in(), body)
