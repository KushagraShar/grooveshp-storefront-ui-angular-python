"""The signed-in shopper's in-app notifications."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx, RequestContext
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_body, validated_query
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/notification/user", tags=["notification"])


def _notification_url(resource: str | int) -> str:
    return f"{get_settings().api_base_url}/notification/user/{resource}"


async def _mark(ctx: RequestContext, action: str, model: Any, body_model: Any = None) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, body_model) if body_model else None
    response = await backend_fetch(ctx)(
        _notification_url(action), method="POST", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, model)


@router.post("/mark-all-as-seen")
async def mark_all_as_seen(ctx: Ctx) -> Any:
    return await _mark(ctx, "mark_all_as_seen", django.MarkAllNotificationUsersAsSeenResponse)


@router.post("/mark-all-as-unseen")
async def mark_all_as_unseen(ctx: Ctx) -> Any:
    return await _mark(ctx, "mark_all_as_unseen", django.MarkAllNotificationUsersAsUnseenResponse)


@router.post("/mark-as-seen")
async def mark_as_seen(ctx: Ctx) -> Any:
    return await _mark(
        ctx,
        "mark_as_seen",
        django.MarkNotificationUsersAsSeenResponse,
        django.MarkNotificationUsersAsSeenBody,
    )


@router.post("/mark-as-unseen")
async def mark_as_unseen(ctx: Ctx) -> Any:
    return await _mark(
        ctx,
        "mark_as_unseen",
        django.MarkNotificationUsersAsUnseenResponse,
        django.MarkNotificationUsersAsUnseenBody,
    )


@router.get("/unseen-count")
async def get_unseen_count(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(_notification_url("unseen_count"), headers=bearer(access_token))
    return parse_data_as(response, django.GetNotificationUserUnseenCountResponse)


@router.get("/{id}")
async def get_notification(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.RetrieveNotificationUserPath)
    query = await validated_query(ctx, django.RetrieveNotificationUserQuery)
    response = await backend_fetch(ctx)(_notification_url(params["id"]), query=query, headers=bearer(access_token))
    return parse_data_as(response, django.RetrieveNotificationUserResponse)


@router.patch("/{id}")
async def update_notification(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.PartialUpdateNotificationUserPath)
    body = await validated_body(ctx, django.PartialUpdateNotificationUserBody)
    response = await backend_fetch(ctx)(
        _notification_url(params["id"]), method="PATCH", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, django.PartialUpdateNotificationUserResponse)


@router.delete("/{id}")
async def delete_notification(ctx: Ctx) -> dict[str, bool]:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.DestroyNotificationUserPath)
    await backend_fetch(ctx)(_notification_url(params["id"]), method="DELETE", headers=bearer(access_token))
    return {"success": True}
