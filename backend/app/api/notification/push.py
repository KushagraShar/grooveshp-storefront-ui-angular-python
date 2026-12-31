"""Notices on a signed-in customer's devices (web push)."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/notification/push", tags=["notification"])


def _push_url(resource: str) -> str:
    return f"{get_settings().api_base_url}/notification/push/{resource}"


@router.post("/subscribe")
async def subscribe(ctx: Ctx) -> None:
    """Register this browser for the store's notices."""
    require_store_feature(ctx, "webPush")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.ApiV1NotificationPushSubscribeCreateBody)
    await backend_fetch(ctx)(_push_url("subscribe"), method="POST", body=body, headers=bearer(access_token))


@router.post("/unsubscribe")
async def unsubscribe(ctx: Ctx) -> None:
    """Remove this browser from the customer's devices.

    Not gated on the store's `webPush` feature, as Django's is not: a device registered before the store switched
    notices off can still be removed.
    """
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.ApiV1NotificationPushUnsubscribeCreateBody)
    await backend_fetch(ctx)(_push_url("unsubscribe"), method="POST", body=body, headers=bearer(access_token))


@router.post("/devices")
async def list_devices(ctx: Ctx) -> Any:
    """The customer's devices.

    A POST because the caller names its own browser's address (`endpoint`), which marks that device `current`.
    """
    require_store_feature(ctx, "webPush")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.ApiV1NotificationPushDevicesCreateBody)
    response = await backend_fetch(ctx)(_push_url("devices"), method="POST", body=body, headers=bearer(access_token))
    return parse_data_as(response, django.ApiV1NotificationPushDevicesCreateResponse)


@router.delete("/devices/{id}")
async def remove_device(ctx: Ctx) -> None:
    """Remove one of the customer's devices; Django checks that it is theirs."""
    require_store_feature(ctx, "webPush")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.ApiV1NotificationPushDevicesDestroyPath)
    await backend_fetch(ctx)(_push_url(f"devices/{params['id']}"), method="DELETE", headers=bearer(access_token))
