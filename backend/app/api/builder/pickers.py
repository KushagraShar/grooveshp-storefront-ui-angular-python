"""What the editor's pickers and buttons ask. Staff only: each answer is the caller's, by their role."""

from typing import Any

from fastapi import APIRouter

from app.builder.staff_api import staff_api
from app.core.context import Ctx
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.validation import validated_query
from app.schemas.django import (
    ApiV1BuilderFeaturesRetrieveResponse,
    ApiV1BuilderLinkLabelsRetrieveQuery,
    ApiV1BuilderLinkLabelsRetrieveResponse,
    ApiV1BuilderLinkSearchRetrieveQuery,
    ApiV1BuilderLinkSearchRetrieveResponse,
    GetWhatsNewSummaryResponse,
)

router = APIRouter(prefix="/api/builder")


@router.get("/features")
async def get_features(ctx: Ctx) -> Any:
    """Which store features are on, and where someone who may change settings turns one on (`turnOnUrl`)."""
    return parse_data_as(await staff_api(ctx).fetch("/builder/features"), ApiV1BuilderFeaturesRetrieveResponse)


@router.get("/link-labels")
async def get_link_labels(ctx: Ctx) -> Any:
    """The name of each record the stored links point at, in the editor's language, else the store's default.

    A record that can no longer be linked keeps its label with `active: false`.
    """
    api = staff_api(ctx)
    query = await validated_query(ctx, ApiV1BuilderLinkLabelsRetrieveQuery)
    response = await api.fetch("/builder/link-labels", query={**query, "locale": request_locale(ctx)})
    return parse_data_as(response, ApiV1BuilderLinkLabelsRetrieveResponse)


@router.get("/link-search")
async def search_links(ctx: Ctx) -> Any:
    """What a link or a record setting can point at that matches what was typed, grouped by kind."""
    api = staff_api(ctx)
    query = await validated_query(ctx, ApiV1BuilderLinkSearchRetrieveQuery)
    response = await api.fetch("/builder/link-search", query={**query, "locale": request_locale(ctx)})
    return parse_data_as(response, ApiV1BuilderLinkSearchRetrieveResponse)


@router.get("/whats-new")
async def get_whats_new(ctx: Ctx) -> Any:
    """How many entries of What's new this person has not read, and where the store admin shows them."""
    return parse_data_as(await staff_api(ctx).fetch("/whats-new/summary"), GetWhatsNewSummaryResponse)
