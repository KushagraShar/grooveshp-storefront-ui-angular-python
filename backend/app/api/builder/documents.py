"""The builder's documents as the editor works on them: their drafts and their history. Staff only.

A document's content is the storefront's own format and opaque here: the editor parses it against the blocks of this
build, and Django checks a save against its catalogue. Django's refusals come back as they are, so the editor can act:
409 `revision_conflict`, 400 `invalid_document` with every problem's JSON pointer.
"""

from typing import Any

from fastapi import APIRouter

from app.builder.staff_api import request_revision, staff_api
from app.core.context import Ctx
from app.core.error import forward_upstream_documented_error
from app.core.exceptions import FetchError
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.builder import (
    BuilderDocumentParams,
    BuilderDraftSave,
    BuilderPageDocumentParams,
    BuilderStorefrontUnavailable,
    BuilderVersionParams,
    BuilderVersionsQuery,
)
from app.schemas.django import (
    ApiV1BuilderDocumentsCheckpointCreateBody,
    ApiV1BuilderDocumentsCheckpointCreateResponse,
    ApiV1BuilderDocumentsDraftUpdateResponse,
    ApiV1BuilderDocumentsListResponse,
    ApiV1BuilderDocumentsRetrieveResponse,
    ApiV1BuilderDocumentsVersionsListResponse,
    ApiV1BuilderDocumentsVersionsRestoreCreateResponse,
    ApiV1BuilderDocumentsVersionsRetrieveResponse,
)
from app.shared.constants.builder_editor import BUILDER_DOCUMENTS_PAGE_SIZE, BUILDER_VERSIONS_PAGE_SIZE

router = APIRouter(prefix="/api/builder/documents")


def _document_path(key: str, rest: str = "") -> str:
    # The key names a kind and a document, `page:about`, and goes out as one encoded segment.
    return f"/builder/documents/{key.replace(':', '%3A')}{rest}"


@router.get("")
async def list_documents(ctx: Ctx) -> Any:
    """Every document in one array, sorted by key, without its content.

    Django pages the list and a store holds a bounded number of documents, so the pages are walked here.
    """
    api = staff_api(ctx)
    documents: list[Any] = []
    page = total_pages = 1
    while page <= total_pages:
        response = await api.fetch("/builder/documents", query={"page": page, "pageSize": BUILDER_DOCUMENTS_PAGE_SIZE})
        answer = parse_data_as(response, ApiV1BuilderDocumentsListResponse)
        documents += answer["results"]
        total_pages = answer.get("totalPages") or 1
        page += 1
    return documents


@router.get("/{key}")
async def get_document(ctx: Ctx) -> Any:
    """The working copy (`draft` and its overlay `i18n`); its `draftRevision` is the `If-Match` of the next save."""
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderDocumentParams)
    return parse_data_as(await api.fetch(_document_path(params["key"])), ApiV1BuilderDocumentsRetrieveResponse)


@router.delete("/{key}")
async def delete_page(ctx: Ctx) -> None:
    """Delete one of the store's own pages; a released one leaves the store in the same transaction.

    Django refuses a page that another released document links to (`page_in_use`).
    """
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderPageDocumentParams)
    await api.fetch(_document_path(params["key"]), method="DELETE", revision=request_revision(ctx))


@router.put("/{key}/draft")
async def save_draft(ctx: Ctx) -> Any:
    """The editor's autosave: the whole working copy, against the revision it was made from (`0` creates it).

    Of Django's faults the documented 503 `storefront_unavailable` comes back too: there was no catalogue to check
    against, and nothing was saved.
    """
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderDocumentParams)
    revision = request_revision(ctx)
    body = await validated_body(ctx, BuilderDraftSave)
    try:
        response = await api.fetch(_document_path(params["key"], "/draft"), method="PUT", body=body, revision=revision)
    except FetchError as error:
        return await forward_upstream_documented_error(ctx, error, BuilderStorefrontUnavailable)
    return parse_data_as(response, ApiV1BuilderDocumentsDraftUpdateResponse)


@router.post("/{key}/checkpoint")
async def save_version(ctx: Ctx) -> Any:
    """A named save: freezes the draft as a version to return to. Autosaves never make one."""
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderDocumentParams)
    body = await validated_body(ctx, ApiV1BuilderDocumentsCheckpointCreateBody)
    response = await api.fetch(_document_path(params["key"], "/checkpoint"), method="POST", body=body)
    ctx.status_code = 201
    return parse_data_as(response, ApiV1BuilderDocumentsCheckpointCreateResponse)


@router.get("/{key}/versions")
async def list_versions(ctx: Ctx) -> Any:
    """A page of the saved and published versions, newest first, without their content."""
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderDocumentParams)
    query = await validated_query(ctx, BuilderVersionsQuery)
    response = await api.fetch(
        _document_path(params["key"], "/versions"),
        query={"page": query.get("page", 1), "pageSize": BUILDER_VERSIONS_PAGE_SIZE},
    )
    return parse_data_as(response, ApiV1BuilderDocumentsVersionsListResponse)


@router.get("/{key}/versions/{number}")
async def get_version(ctx: Ctx) -> Any:
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderVersionParams)
    response = await api.fetch(_document_path(params["key"], f"/versions/{params['number']}"))
    return parse_data_as(response, ApiV1BuilderDocumentsVersionsRetrieveResponse)


@router.post("/{key}/versions/{number}/restore")
async def restore_version(ctx: Ctx) -> Any:
    """Put a version back as the DRAFT, never as the live page: publishing is a step of its own.

    Django does not check it against today's catalogue; the editor upgrades old blocks when it opens the draft.
    """
    api = staff_api(ctx)
    params = await router_params(ctx, BuilderVersionParams)
    revision = request_revision(ctx)
    response = await api.fetch(
        _document_path(params["key"], f"/versions/{params['number']}/restore"), method="POST", revision=revision
    )
    return parse_data_as(response, ApiV1BuilderDocumentsVersionsRestoreCreateResponse)
