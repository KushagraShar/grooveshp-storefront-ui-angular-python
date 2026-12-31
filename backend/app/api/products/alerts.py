"""Product alerts: back in stock, or a lower price."""

from typing import Any
from urllib.parse import quote

from fastapi import APIRouter

from app.core.auth import get_all_auth_access_token, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    ConfirmProductAlertByTokenPath,
    ConfirmProductAlertByTokenResponse,
    CreateProductAlertBody,
    CreateProductAlertResponse,
    DestroyProductAlertPath,
    ListProductAlertQuery,
    ListProductAlertResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/products/alerts")


@router.get("")
async def list_alerts(ctx: Ctx) -> Any:
    """The signed-in shopper's alerts. A guest cannot list any."""
    require_store_feature(ctx, "productAlerts")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, ListProductAlertQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/alert",
        query=query,
        headers=bearer(access_token),
    )
    return parse_data_as(response, ListProductAlertResponse)


@router.post("")
async def create_alert(ctx: Ctx) -> Any:
    """Subscribe the signed-in shopper, or a guest's email, to an alert.

    Django answers a signed-in shopper with the alert, active at once, or a 409 when they already
    have that one. A guest always gets a ``detail``, whatever the address: their alert starts only
    when they confirm the emailed link (``confirm_alert``). The response is the union of the two.
    """
    require_store_feature(ctx, "productAlerts")
    access_token = await get_all_auth_access_token(ctx)
    body = await validated_body(ctx, CreateProductAlertBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/alert",
        method="POST",
        body=body,
        headers=bearer(access_token) if access_token else None,
    )
    return parse_data_as(response, CreateProductAlertResponse)


@router.post("/confirm/{token}")
async def confirm_alert(ctx: Ctx) -> Any:
    """Start a guest's alert with the token from its confirmation email.

    POST only, like the Django endpoint behind it: the emailed link opens a page whose button calls
    this, so a mail scanner that prefetches the link starts nothing. A 400
    (``confirmation_link_invalid``) and a 410 (``confirmation_expired``) come back with their status,
    so the page can say which one it was.
    """
    params = await router_params(ctx, ConfirmProductAlertByTokenPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/alert/confirm/{quote(params['token'], safe='')}",
        method="POST",
    )
    return parse_data_as(response, ConfirmProductAlertByTokenResponse)


@router.delete("/{id}")
async def delete_alert(ctx: Ctx) -> None:
    """Cancel an alert. Django lets only its subscriber (or staff) do it."""
    require_store_feature(ctx, "productAlerts")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, DestroyProductAlertPath)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/alert/{params['id']}",
        method="DELETE",
        headers=bearer(access_token),
    )
