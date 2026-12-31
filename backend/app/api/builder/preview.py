"""Pages drawn as if some drafts were released: the editor's preview, and the links that share one."""

from typing import Any

from fastapi import APIRouter

from app.builder.data_loaders import ReadOptions
from app.builder.preview import builder_preview_of
from app.builder.staff_api import staff_api
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.builder import (
    BuilderPreviewLinkParams,
    BuilderPreviewLinkWrite,
    BuilderPreviewRequest,
    BuilderShareParams,
    BuilderShareQuery,
)
from app.schemas.django import (
    ApiV1BuilderPreviewLinksCreateResponse,
    ApiV1BuilderPreviewLinksListResponse,
    ApiV1BuilderPreviewResolveCreateResponse,
    ApiV1BuilderPreviewRetrieveResponse,
)
from app.settings import get_settings
from app.shared.utils.builder_editor import is_page_document, parse_builder_document_key

router = APIRouter(prefix="/api/builder")


@router.post("/preview")
async def preview_drafts(ctx: Ctx) -> Any:
    """The page the body names and the store's menus, as publishing the working copies now would serve them.

    Django resolves the copies in place of the release's documents of their keys, and its answer goes through what the
    published routes run. The staff token also goes to the image read, so a draft shows an image nobody has published.
    """
    api = staff_api(ctx)
    documents = (await validated_body(ctx, BuilderPreviewRequest))["documents"]
    page = next(key for key in documents if is_page_document(key))
    body = {"pageKey": parse_builder_document_key(page).name, "locale": request_locale(ctx), "documents": documents}
    response = await api.fetch("/builder/preview/resolve", method="POST", body=body)
    resolved = parse_data_as(response, ApiV1BuilderPreviewResolveCreateResponse)
    return await builder_preview_of(ctx, page, resolved, ReadOptions(keep_hidden=True, staff_headers=api.headers))


# --- share links ---


@router.get("/preview-links")
async def list_preview_links(ctx: Ctx) -> Any:
    """The links that still open, newest first, without their tokens."""
    return parse_data_as(await staff_api(ctx).fetch("/builder/preview-links"), ApiV1BuilderPreviewLinksListResponse)


@router.post("/preview-links")
async def create_preview_link(ctx: Ctx) -> Any:
    """Freeze the saved drafts named behind a link that anyone can open for a while.

    Django checks every draft like a save, and the `revisions` the person reviewed. The answer carries the `token`,
    this once: only its hash is kept.
    """
    api = staff_api(ctx)
    body = await validated_body(ctx, BuilderPreviewLinkWrite)
    response = await api.fetch("/builder/preview-links", method="POST", body=body)
    ctx.status_code = 201
    return parse_data_as(response, ApiV1BuilderPreviewLinksCreateResponse)


@router.delete("/preview-links/{id}")
async def revoke_preview_link(ctx: Ctx) -> None:
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderPreviewLinkParams)
    await api.fetch(f"/builder/preview-links/{params['id']}", method="DELETE")


@router.get("/shared/{token}")
async def get_shared_page(ctx: Ctx) -> Any:
    """What a share link shows: its page (`?page=`) with the frozen drafts in place of the release's documents.

    The token is the only credential, so this route is public, reads no staff session and is kept by no cache.
    """
    ctx.response_headers["Cache-Control"] = "private, no-store"
    ctx.response_headers["X-Robots-Tag"] = "noindex, nofollow"
    token = (await router_params(ctx, BuilderShareParams))["token"]
    page = (await validated_query(ctx, BuilderShareQuery))["page"]
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/builder/preview/{token}/{page}", query={"locale": request_locale(ctx)}
    )
    resolved = parse_data_as(response, ApiV1BuilderPreviewRetrieveResponse)
    return await builder_preview_of(ctx, f"page:{page}", resolved, ReadOptions(share_token=token))
