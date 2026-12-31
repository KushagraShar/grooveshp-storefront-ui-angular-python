"""The store's offers.

Django resolves an offer's name and description itself, in the store's default language when none is named: without
`languageCode` the English page rendered Greek cards. It is in the cache key for the same reason. Django answers 404,
not 403, for a store without promotions, so such a store looks like one that never had the route.
"""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.raw_query import raw_param
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_query
from app.schemas.django import ListProductPromotionsPath, ListProductPromotionsResponse, ListPublicPromotionsResponse
from app.schemas.localized_query import LocalizedQuery
from app.settings import get_settings

router = APIRouter(prefix="/api/promotions")

# Shorter than the catalogue's: an offer has an end, and a stale one advertises a discount the cart will refuse.
# Django purges both on every edit, so the time is only the backstop.
_MAX_AGE = 60 * 5


@router.get("")
@cached_route(
    name="PublicPromotionList",
    max_age=_MAX_AGE,
    stale_max_age=60 * 30,
    key=lambda ctx: tenant_cache_key(ctx, f"promotions:public:{raw_param(ctx, 'languageCode')}"),
)
async def list_offers(ctx: Ctx) -> Any:
    require_store_feature(ctx, "promotions")
    query = await validated_query(ctx, LocalizedQuery)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/promotion", query=query)
    return parse_data_as(response, ListPublicPromotionsResponse)


@router.get("/product/{product_id}")
@cached_route(
    name="ProductPromotionList",
    max_age=_MAX_AGE,
    # A row holds until the first end among the promotions its price rests on, and no entry outlives one.
    valid_until=lambda offers: [offer.get("validUntil") for offer in offers],
    key=lambda ctx: tenant_cache_key(
        ctx, f"promotions:product:{ctx.path_params['product_id']}:{raw_param(ctx, 'languageCode')}"
    ),
)
async def list_product_offers(ctx: Ctx) -> Any:
    """The offers that apply to one product. Their prices are the consumer's for every caller."""
    require_store_feature(ctx, "promotions")
    params = await router_params(ctx, ListProductPromotionsPath)
    query = await validated_query(ctx, LocalizedQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/promotion/product/{params['product_id']}",
        query=query,
    )
    return parse_data_as(response, ListProductPromotionsResponse)
