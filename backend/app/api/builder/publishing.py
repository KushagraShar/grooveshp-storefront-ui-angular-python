"""Publishing drafts, now or later. Staff only; Django refuses the STAFF role.

Django validates every draft in full, references included, and publishes the named documents together or none of them.
Its refusals come back as they are: 400 `invalid_document` with every problem's document (`nothing_to_publish` when no
draft differs from what is live), 409 `revision_conflict` when a draft moved since the person reviewed it.
"""

from typing import Any

from fastapi import APIRouter

from app.builder.staff_api import staff_api
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    ApiV1BuilderPublishCheckCreateBody,
    ApiV1BuilderPublishCheckCreateResponse,
    ApiV1BuilderPublishCreateBody,
    ApiV1BuilderPublishCreateResponse,
    ApiV1BuilderSchedulesAcknowledgeCreatePath,
    ApiV1BuilderSchedulesAcknowledgeCreateResponse,
    ApiV1BuilderSchedulesCreateBody,
    ApiV1BuilderSchedulesCreateResponse,
    ApiV1BuilderSchedulesDestroyPath,
    ApiV1BuilderSchedulesDestroyResponse,
    ApiV1BuilderSchedulesListQuery,
    ApiV1BuilderSchedulesListResponse,
)

router = APIRouter(prefix="/api/builder")


@router.post("/publish")
async def publish(ctx: Ctx) -> Any:
    """Answers the new release."""
    api = staff_api(ctx)
    body = await validated_body(ctx, ApiV1BuilderPublishCreateBody)
    response = await api.fetch("/builder/publish", method="POST", body=body)
    return parse_data_as(response, ApiV1BuilderPublishCreateResponse)


@router.post("/publish/check")
async def check_publish(ctx: Ctx) -> Any:
    """What publishing would do, without doing it: `{ok, changed, problems}`."""
    api = staff_api(ctx)
    body = await validated_body(ctx, ApiV1BuilderPublishCheckCreateBody)
    response = await api.fetch("/builder/publish/check", method="POST", body=body)
    return parse_data_as(response, ApiV1BuilderPublishCheckCreateResponse)


# --- scheduled publishes ---


@router.get("/schedules")
async def list_schedules(ctx: Ctx) -> Any:
    """A page of them, soonest first; `?status=` narrows to pending, published, cancelled or failed."""
    api = staff_api(ctx)
    query = await validated_query(ctx, ApiV1BuilderSchedulesListQuery)
    return parse_data_as(await api.fetch("/builder/schedules", query=query), ApiV1BuilderSchedulesListResponse)


@router.post("/schedules")
async def create_schedule(ctx: Ctx) -> Any:
    """The drafts are validated and frozen now: what goes live at `scheduledFor` is what was checked."""
    api = staff_api(ctx)
    body = await validated_body(ctx, ApiV1BuilderSchedulesCreateBody)
    response = await api.fetch("/builder/schedules", method="POST", body=body)
    return parse_data_as(response, ApiV1BuilderSchedulesCreateResponse)


@router.delete("/schedules/{id}")
async def cancel_schedule(ctx: Ctx) -> Any:
    """It stays listed as `cancelled`; 409 `schedule_not_pending` once it has run."""
    api = staff_api(ctx)
    params = await router_params(ctx, ApiV1BuilderSchedulesDestroyPath)
    response = await api.fetch(f"/builder/schedules/{params['id']}", method="DELETE")
    return parse_data_as(response, ApiV1BuilderSchedulesDestroyResponse)


@router.post("/schedules/{id}/acknowledge")
async def acknowledge_schedule(ctx: Ctx) -> Any:
    """Say that a failed one was seen, after which it stops showing as needing attention."""
    api = staff_api(ctx)
    params = await router_params(ctx, ApiV1BuilderSchedulesAcknowledgeCreatePath)
    response = await api.fetch(f"/builder/schedules/{params['id']}/acknowledge", method="POST")
    return parse_data_as(response, ApiV1BuilderSchedulesAcknowledgeCreateResponse)
