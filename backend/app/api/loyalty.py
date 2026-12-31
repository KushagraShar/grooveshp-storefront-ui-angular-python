"""The store's points programme. All but the tier ladder is per user, so never cached."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import get_all_auth_access_token, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/loyalty", tags=["loyalty"])


def _loyalty_url(resource: str) -> str:
    return f"{get_settings().api_base_url}/loyalty/{resource}"


@router.get("/tiers")
@cached_route(
    name="loyalty-tiers",
    max_age=300,
    stale_max_age=600,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, "loyalty-tiers"),
)
async def list_tiers(ctx: Ctx) -> Any:
    """The store's tier ladder: names, the level each starts at, what each multiplies.

    Public reference data, the same for every visitor: the programme's page exists to sell it to people who have not
    joined it. So no session is read here, and the answer is cached per store.
    """
    require_store_feature(ctx, "loyalty")
    response = await backend_fetch(ctx)(_loyalty_url("tiers"))
    return parse_data_as(response, django.ListLoyaltyTiersResponse)


@router.get("/summary")
async def get_summary(ctx: Ctx) -> Any:
    require_store_feature(ctx, "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(_loyalty_url("summary"), headers=bearer(access_token))
    return parse_data_as(response, django.GetLoyaltySummaryResponse)


@router.get("/transactions")
async def list_transactions(ctx: Ctx) -> Any:
    require_store_feature(ctx, "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, django.ListLoyaltyTransactionsQuery)
    response = await backend_fetch(ctx)(_loyalty_url("transactions"), query=query, headers=bearer(access_token))
    return parse_data_as(response, django.ListLoyaltyTransactionsResponse)


@router.get("/referral")
async def get_referral(ctx: Ctx) -> Any:
    """The shopper's referral code, share link and what it has earned.

    A store that pays nothing for referrals gets Django's 404 `referral_off`.
    """
    require_store_feature(ctx, "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(_loyalty_url("referral"), headers=bearer(access_token))
    return parse_data_as(response, django.GetLoyaltyReferralResponse)


@router.get("/product/points")
async def get_products_points(ctx: Ctx) -> Any:
    """The points each product earns the signed-in shopper, for a whole cart in one request."""
    require_store_feature(ctx, "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, django.GetProductsLoyaltyPointsQuery)
    response = await backend_fetch(ctx)(_loyalty_url("product/points"), query=query, headers=bearer(access_token))
    return parse_data_as(response, django.GetProductsLoyaltyPointsResponse)


@router.get("/product/{id}/points")
async def get_product_points(ctx: Ctx) -> Any:
    """The points one product earns, for a guest too."""
    require_store_feature(ctx, "loyalty")
    access_token = await get_all_auth_access_token(ctx)
    params = await router_params(ctx, django.GetProductLoyaltyPointsPath)
    response = await backend_fetch(ctx)(
        _loyalty_url(f"product/{params['id']}/points"), headers=bearer(access_token) if access_token else None
    )
    return parse_data_as(response, django.GetProductLoyaltyPointsResponse)


@router.post("/streak/read")
async def record_reading_day(ctx: Ctx) -> Any:
    """Count today's reading for the store's reading reward; answers the streak as it now stands.

    No body: Django keeps the day, never which article.
    """
    require_store_feature(ctx, "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(_loyalty_url("streak/read"), method="POST", headers=bearer(access_token))
    return parse_data_as(response, django.RecordReadingDayResponse)


@router.put("/streak/badge")
async def set_reading_badge(ctx: Ctx) -> Any:
    """Whether the shopper's reading badge shows beside their comments; answers the streak as it now stands."""
    require_store_feature(ctx, "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.SetReadingBadgeBody)
    response = await backend_fetch(ctx)(
        _loyalty_url("streak/badge"), method="PUT", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, django.SetReadingBadgeResponse)
