"""The store's brand guide, and its history. Staff only; Django lets ADMIN and OWNER write."""

from typing import Any

from fastapi import APIRouter

from app.builder.staff_api import request_revision, staff_api
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.builder import BuilderBrandGuideHistoryParams, BuilderVersionsQuery
from app.schemas.django import (
    ApiV1BuilderBrandGuideHistoryListResponse,
    ApiV1BuilderBrandGuideHistoryRestoreCreateResponse,
    ApiV1BuilderBrandGuideHistoryRetrieveResponse,
    ApiV1BuilderBrandGuideRetrieveResponse,
    ApiV1BuilderBrandGuideUpdateBody,
    ApiV1BuilderBrandGuideUpdateResponse,
)
from app.shared.constants.builder_editor import BUILDER_VERSIONS_PAGE_SIZE

router = APIRouter(prefix="/api/builder/brand-guide")


@router.get("")
async def get_brand_guide(ctx: Ctx) -> Any:
    """The guide with the store's languages and the field caps; the defaults at `revision: 0` when none is saved."""
    return parse_data_as(await staff_api(ctx).fetch("/builder/brand-guide"), ApiV1BuilderBrandGuideRetrieveResponse)


@router.put("")
async def replace_brand_guide(ctx: Ctx) -> Any:
    """Django's 409 `revision_conflict` and its errors per field come back as they are, for the panel to act on."""
    api = staff_api(ctx)
    revision = request_revision(ctx)
    body = await validated_body(ctx, ApiV1BuilderBrandGuideUpdateBody)
    response = await api.fetch("/builder/brand-guide", method="PUT", body=body, revision=revision)
    return parse_data_as(response, ApiV1BuilderBrandGuideUpdateResponse)


@router.get("/history")
async def list_brand_guide_history(ctx: Ctx) -> Any:
    api = staff_api(ctx)
    query = await validated_query(ctx, BuilderVersionsQuery)
    response = await api.fetch(
        "/builder/brand-guide/history", query={"page": query.get("page", 1), "pageSize": BUILDER_VERSIONS_PAGE_SIZE}
    )
    return parse_data_as(response, ApiV1BuilderBrandGuideHistoryListResponse)


@router.get("/history/{id}")
async def get_brand_guide_snapshot(ctx: Ctx) -> Any:
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderBrandGuideHistoryParams)
    response = await api.fetch(f"/builder/brand-guide/history/{params['id']}")
    return parse_data_as(response, ApiV1BuilderBrandGuideHistoryRetrieveResponse)


@router.post("/history/{id}/restore")
async def restore_brand_guide_snapshot(ctx: Ctx) -> Any:
    """Put a snapshot back as a new revision. Django checks it against today's languages again."""
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderBrandGuideHistoryParams)
    revision = request_revision(ctx)
    response = await api.fetch(f"/builder/brand-guide/history/{params['id']}/restore", method="POST", revision=revision)
    return parse_data_as(response, ApiV1BuilderBrandGuideHistoryRestoreCreateResponse)
