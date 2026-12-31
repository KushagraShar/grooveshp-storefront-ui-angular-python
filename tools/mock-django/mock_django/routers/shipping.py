"""Countries, deliveries, pickup points and the ways to pay."""

from fastapi import APIRouter, Request

from ..context import Caller, Query
from ..http import Params, Row, find, paginated
from ..text import folded

router = APIRouter()


@router.get("/country")
async def countries(request: Request, caller: Caller, params: Query):
    shipping = caller.state.shipping
    shippable = params.flag("shippable") or params.flag("homeDelivery")
    rows = [row for row in shipping.countries if not shippable or row["alpha2"] in shipping.shippable]
    return paginated(request, rows)


@router.get("/region")
async def regions(request: Request, caller: Caller, params: Query):
    country = params.text("country")
    return paginated(request, [row for row in caller.state.shipping.regions if country in (None, row["country"])])


@router.get("/region/{country}/get_regions_by_country_alpha_2")
async def regions_of(country: str, caller: Caller):
    return [row for row in caller.state.shipping.regions if row["country"] == country.upper()]


@router.get("/pay_way")
async def pay_ways(request: Request, caller: Caller, params: Query):
    shipping = caller.state.shipping
    rows = shipping.pay_ways
    provider, kind = params.text("shippingProviderCode"), params.text("shippingKind")
    if provider and kind:
        rows = shipping.pay_ways_of(shipping.service(provider, kind))
    return paginated(request, rows)


@router.get("/pay_way/{number}")
async def pay_way(number: int, caller: Caller):
    return caller.state.shipping.pay_way(number)


@router.get("/shipping/options")
async def options(caller: Caller, params: Query):
    value = params.number("orderValueAmount") or 0
    grams = params.integer("weightGrams", 0)
    return caller.state.shipping.options(params.text("countryCode") or "GR", value, grams)


@router.get("/shipping/policy")
async def policy(caller: Caller):
    return caller.state.shipping.policy()


@router.get("/shipping/free-shipping-info")
async def free_shipping_info(caller: Caller, params: Query):
    return caller.state.shipping.free_shipping_info(params.text("countryCode"))


@router.get("/shipping/cart")
async def cart_estimate(caller: Caller):
    carts = caller.state.carts
    cart = carts.of(caller.user, caller.cart_id)
    if not cart.lines:
        return {"estimate": None}
    estimate = caller.state.shipping.estimate(carts.view(cart, caller.locale)["payableTotal"])
    return {"estimate": {name: estimate[name] for name in ("countryCode", "price", "currency", "free")}}


@router.get("/shipping/product/{number}")
async def product_estimate(number: int, caller: Caller):
    product = caller.state.catalogue.product(number)
    return {"estimate": caller.state.shipping.estimate(product.final_price, product.stock > 0)}


def _near(rows: list[Row], params: Params, *fields: str) -> list[Row]:
    """The pickup points whose name, address or postcode holds what was typed."""
    wanted = folded(params.text("search") or params.text("postalCode") or "")
    return [row for row in rows if any(wanted in folded(row[field]) for field in fields)]


@router.get("/shipping/acs/stations")
async def stations(request: Request, caller: Caller, params: Query):
    rows = _near(caller.state.shipping.stations, params, "name", "addressLine1", "city", "postalCode")
    if number := params.text("externalId"):
        rows = [row for row in rows if row["externalId"] == number]
    if kind := params.number("shopKind"):
        rows = [row for row in rows if row["shopKind"] == kind]
    detail_only = ("addressLine2", "region", "phone")
    return paginated(request, [{key: row[key] for key in row if key not in detail_only} for row in rows])


@router.get("/shipping/acs/stations/{uuid}")
async def station(uuid: str, caller: Caller):
    return find(caller.state.shipping.stations, lambda row: row["uuid"] == uuid)


@router.post("/shipping/acs/address-validation")
async def validate_address():
    """The carrier knows nothing better than what was typed."""
    return {}


@router.get("/shipping/boxnow/lockers")
async def lockers(request: Request, caller: Caller, params: Query):
    rows = _near(caller.state.shipping.lockers, params, "name", "addressLine1", "postalCode")
    if number := params.text("externalId"):
        rows = [row for row in rows if row["externalId"] == number]
    if size := params.number("compartmentSize"):
        rows = [row for row in rows if size in row["compartmentSizes"]]
    return paginated(request, rows)


@router.get("/shipping/boxnow/lockers/{number}")
async def locker(number: int, caller: Caller):
    return find(caller.state.shipping.lockers, lambda row: row["id"] == number)
