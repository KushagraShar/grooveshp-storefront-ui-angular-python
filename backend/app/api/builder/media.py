"""The media library of the editor's image picker. Staff only."""

from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.builder.staff_api import staff_api
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.proxy import proxy_upload
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    ApiV1BuilderMediaDestroyPath,
    ApiV1BuilderMediaListQuery,
    ApiV1BuilderMediaListResponse,
    ApiV1BuilderMediaPartialUpdateBody,
    ApiV1BuilderMediaPartialUpdatePath,
    ApiV1BuilderMediaPartialUpdateResponse,
    ApiV1BuilderMediaRetrievePath,
    ApiV1BuilderMediaRetrieveResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/builder/media")


@router.get("")
async def list_media(ctx: Ctx) -> Any:
    """The library, newest first unless `ordering` says otherwise; `search` matches the file name and the alt text."""
    api = staff_api(ctx)
    query = await validated_query(ctx, ApiV1BuilderMediaListQuery)
    return parse_data_as(await api.fetch("/builder/media", query=query), ApiV1BuilderMediaListResponse)


@router.post("")
async def upload_image(ctx: Ctx) -> Response:
    """Stream an image through to Django (`file`, `focalX`, `focalY`, `alt`), which answers the asset.

    Its reply is piped and so not checked here: the asset already there, `duplicate: true`, when the same image comes
    again, or why Django refuses it.
    """
    headers = staff_api(ctx).headers
    return await proxy_upload(ctx, f"{get_settings().api_base_url}/builder/media", headers)


@router.get("/{id}")
async def get_image(ctx: Ctx) -> Any:
    api = staff_api(ctx)
    params = await router_params(ctx, ApiV1BuilderMediaRetrievePath)
    return parse_data_as(await api.fetch(f"/builder/media/{params['id']}"), ApiV1BuilderMediaRetrieveResponse)


@router.patch("/{id}")
async def update_image(ctx: Ctx) -> Any:
    """Change the focal point and the alt text of the languages named; the file never changes."""
    api = staff_api(ctx)
    params = await router_params(ctx, ApiV1BuilderMediaPartialUpdatePath)
    body = await validated_body(ctx, ApiV1BuilderMediaPartialUpdateBody)
    response = await api.fetch(f"/builder/media/{params['id']}", method="PATCH", body=body)
    return parse_data_as(response, ApiV1BuilderMediaPartialUpdateResponse)


@router.delete("/{id}")
async def delete_image(ctx: Ctx) -> None:
    """Django refuses an image that a published page uses: 409 `media_in_use`, with the pages it is `usedBy`."""
    api = staff_api(ctx)
    params = await router_params(ctx, ApiV1BuilderMediaDestroyPath)
    await api.fetch(f"/builder/media/{params['id']}", method="DELETE")
