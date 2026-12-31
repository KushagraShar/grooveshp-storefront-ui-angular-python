"""Wholesale: a business customer's prices and profile.

Never cached: prices are per customer group and the profile is per user, so a shared answer would show one customer's
to another.
"""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body, validated_query
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/b2b", tags=["b2b"])


@router.get("/prices")
async def list_prices(ctx: Ctx) -> Any:
    require_store_feature(ctx, "wholesale")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, django.GetB2bPricesQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/b2b/prices", query=query, headers=create_headers(ctx, None, access_token)
    )
    return parse_data_as(response, django.GetB2bPricesResponse)


@router.get("/profile")
async def get_profile(ctx: Ctx) -> Any:
    require_store_feature(ctx, "wholesale")
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/b2b/profile", headers=create_headers(ctx, None, access_token)
    )
    return parse_data_as(response, django.GetB2bProfileResponse)


@router.put("/profile")
async def submit_profile(ctx: Ctx) -> Any:
    require_store_feature(ctx, "wholesale")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.SubmitB2bProfileBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/b2b/profile",
        method="PUT",
        body=body,
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, django.SubmitB2bProfileResponse)
