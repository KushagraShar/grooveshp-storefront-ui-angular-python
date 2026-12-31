"""What shipping costs: the store's options and policy, one product's, and the visitor's cart's."""

import asyncio
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.cart_session import get_cart_identity_headers
from app.core.context import Ctx, RequestContext
from app.core.django_limits import COURIER_READ_LIMIT_MS
from app.core.parser import parse_data_as
from app.core.raw_query import raw_param
from app.core.validation import router_params, validated_query
from app.schemas.django import (
    GetCartShippingResponse,
    GetFreeShippingInfoQuery,
    GetFreeShippingInfoResponse,
    GetProductShippingPath,
    GetProductShippingResponse,
    GetShippingPolicyResponse,
    ListRegionsByCountryResponse,
    ListShippingOptionsQuery,
    ListShippingOptionsResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/shipping")

_FREE_SHIPPING_FILTERS = ("countryCode", "currency")
# The region picks the shipping zone, so it has a price of its own.
_OPTION_FILTERS = ("countryCode", "orderValueAmount", "currency", "weightGrams", "regionId")


def _key_of(ctx: RequestContext, names: tuple[str, ...]) -> str:
    return "|".join(raw_param(ctx, name) for name in names)


@router.get("/free-shipping-info")
@cached_route(
    name="shipping.freeShippingInfo",
    # The thresholds are the merchant's to change, and seldom do.
    max_age=60,
    stale_max_age=60 * 5,
    key=lambda ctx: tenant_cache_key(ctx, f"shipping-free-info:{_key_of(ctx, _FREE_SHIPPING_FILTERS)}"),
)
async def get_free_shipping_info(ctx: Ctx) -> Any:
    """The "free shipping over X" thresholds per carrier and kind, the ones the checkout prices by."""
    query = await validated_query(ctx, GetFreeShippingInfoQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/shipping/free-shipping-info",
        query={name: query.get(name) for name in _FREE_SHIPPING_FILTERS},
        headers=create_headers(ctx),
    )
    return parse_data_as(response, GetFreeShippingInfoResponse)


async def _names_a_cart(ctx: RequestContext) -> bool:
    return bool(await get_cart_identity_headers(ctx))


@router.get("/options")
@cached_route(
    name="shipping.options",
    # A price that changes (free shipping switched on, a courier's tariff) reaches the picker within a minute.
    max_age=60,
    stale_max_age=60 * 5,
    # Django also says whether the visitor's cart fits a carrier's parcels, so only a request that names no cart has
    # an answer that is everybody's.
    should_bypass_cache=_names_a_cart,
    # The route reads the cart from the request's cookies; the key never does.
    varies=("cookie",),
    key=lambda ctx: tenant_cache_key(ctx, _key_of(ctx, _OPTION_FILTERS)),
)
async def list_shipping_options(ctx: Ctx) -> Any:
    """The price of each delivery, from the source order creation prices by, live courier quotes included."""
    query = await validated_query(ctx, ListShippingOptionsQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/shipping/options",
        query={name: query.get(name) for name in _OPTION_FILTERS},
        headers={**create_headers(ctx), **await get_cart_identity_headers(ctx)},
        timeout=COURIER_READ_LIMIT_MS,
    )
    return parse_data_as(response, ListShippingOptionsResponse)


@router.get("/cart")
async def get_cart_shipping(ctx: Ctx) -> Any:
    """What shipping the visitor's cart costs as it is: the cart's "shipping from X" line.

    Priced as checkout would, to the store's first shipping country. `estimate` is null when the request names no cart,
    the cart is empty, or no delivery can take it. The answer is that cart's alone, so it is never cached.
    """
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/shipping/cart",
        headers={**create_headers(ctx), **await get_cart_identity_headers(ctx)},
        timeout=COURIER_READ_LIMIT_MS,
    )
    return parse_data_as(response, GetCartShippingResponse)


@router.get("/product/{product_id}")
@cached_route(
    name="shipping.product",
    # Django's shipping, products, promotions and categories surfaces purge it: each of them can move the price.
    max_age=60 * 5,
    # The delivery date holds only until this moment, so no entry outlives it.
    valid_until=lambda answer: [(answer.get("estimate") or {}).get("estimatedDeliveryValidUntil")],
    key=lambda ctx: tenant_cache_key(ctx, f"shipping-product:{ctx.path_params['product_id']}"),
)
async def get_product_shipping(ctx: Ctx) -> Any:
    """What shipping one product costs bought on its own: the product page's "shipping from X" line."""
    params = await router_params(ctx, GetProductShippingPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/shipping/product/{params['product_id']}",
        headers=create_headers(ctx),
        timeout=COURIER_READ_LIMIT_MS,
    )
    return parse_data_as(response, GetProductShippingResponse)


async def _regions_of(ctx: RequestContext, country: str) -> list[dict[str, Any]]:
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/region/{quote(country, safe='')}/get_regions_by_country_alpha_2",
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListRegionsByCountryResponse)


@router.get("/policy")
@cached_route(
    name="shipping.policy",
    # Django purges it when a rate or a zone changes; a region renamed reaches it when it expires.
    max_age=60 * 30,
    stale_max_age=60 * 60 * 24,
    key=lambda ctx: tenant_cache_key(ctx, "shipping-policy"),
)
async def get_shipping_policy(ctx: Ctx) -> list[dict[str, Any]]:
    """The store's shipping policy: one row per country, carrier and kind it delivers with.

    A row names the regions it is for, and a country-wide home delivery those it does not reach. Each row carries both
    sets' records, from one read per such country, so that a page names them in its language without asking itself. A
    store with no such row makes no second read.
    """
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/shipping/policy",
        headers=create_headers(ctx),
    )
    entries = parse_data_as(response, GetShippingPolicyResponse)

    countries = list(
        dict.fromkeys(entry["countryCode"] for entry in entries if entry["regionCodes"] or entry["excludedRegionCodes"])
    )
    regions_by_country = dict(
        zip(countries, await asyncio.gather(*(_regions_of(ctx, country) for country in countries)), strict=True)
    )
    regions = {region["alpha"]: region for listed in regions_by_country.values() for region in listed}

    # A country whose region zones add up to all of it is not a limit.
    at_home = {code for entry in entries if entry["kind"] == "home_delivery" for code in entry["regionCodes"]}
    reached_everywhere = {
        country
        for country, listed in regions_by_country.items()
        if all(region["alpha"] in at_home for region in listed)
    }

    def records(codes: list[str]) -> list[dict[str, Any]]:
        return [regions[code] for code in codes if code in regions]

    return [
        {
            **entry,
            "regions": records(entry["regionCodes"]),
            "excludedRegions": records(entry["excludedRegionCodes"]),
            "homeReachesEveryRegion": entry["countryCode"] in reached_everywhere,
        }
        for entry in entries
    ]
