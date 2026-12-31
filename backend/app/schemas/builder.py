"""What the page builder's routes take, by its structure: what a block's settings may hold is Django's check.

The patterns spell their characters out, since `\\d` and `\\w` take every script's digits and letters here.
"""

from collections.abc import Mapping, Sequence
from typing import Annotated, Any, Final, Literal

from pydantic import AfterValidator, Field, StringConstraints, model_validator

from app.schemas.base import MISSING, Opt, WireModel
from app.schemas.django import StaffSessionResponse
from app.schemas.text_schema import TextSchema
from app.shared.constants.builder import BUILDER_NODE_ID_MAX_LENGTH
from app.shared.constants.builder_editor import BUILDER_DOCUMENT_KEY_PATTERN, BUILDER_PREVIEW_MAX_DOCUMENTS
from app.shared.utils.builder_editor import is_page_document, parse_builder_document_key

_SLUG: Final = r"^[-0-9A-Za-z_]{1,64}$"

RecordId = Annotated[str, StringConstraints(pattern=r"^[0-9]{1,10}$")]
PageKey = Annotated[str, StringConstraints(pattern=_SLUG)]
NodeId = Annotated[str, StringConstraints(pattern=rf"^[0-9A-Za-z_-]{{1,{BUILDER_NODE_ID_MAX_LENGTH}}}$")]
DocumentKey = Annotated[str, StringConstraints(pattern=BUILDER_DOCUMENT_KEY_PATTERN)]


# --- the staff session ---


class BuilderSessionBody(WireModel):
    """`POST /api/builder/session`: the single-use ticket of Django's admin."""

    ticket: Annotated[str, Field(min_length=1, max_length=512)]


class BuilderSession(StaffSessionResponse):
    """A staff member's session as the cookie holds it."""

    token: Annotated[str, Field(min_length=1)]


# --- the catalogue and the published pages ---


class BuilderCatalogueQuery(WireModel):
    """The store's design (its schema) to list the blocks of."""

    schema: Opt[TextSchema] = MISSING  # type: ignore[assignment]


class BuilderPageParams(WireModel):
    pageKey: PageKey


# --- documents ---


class BuilderDocumentParams(WireModel):
    key: DocumentKey


def _own_page(key: str) -> str:
    if parse_builder_document_key(key).kind != "page":
        raise ValueError("only a page can be deleted")
    return key


class BuilderPageDocumentParams(WireModel):
    """One of the store's own pages (`page:<slug>`): the only document a delete may name."""

    key: Annotated[DocumentKey, AfterValidator(_own_page)]


class BuilderVersionParams(BuilderDocumentParams):
    number: RecordId


class BuilderVersionsQuery(WireModel):
    """The page of a history to read, newest first."""

    page: Opt[Annotated[str, StringConstraints(pattern=r"^[0-9]{1,6}$")]] = MISSING


class BuilderRevisionHeaders(WireModel):
    """The revision a change is made against, `0` for a document that does not exist yet."""

    if_match: Annotated[RecordId, Field(alias="if-match")]


def _orders_all(nodes: Mapping[str, Any], order: Sequence[str]) -> bool:
    """Whether `order` names every id of `nodes` exactly once, as Django requires of a saved document."""
    return len(order) == len(nodes) and set(order) == set(nodes)


class DraftNode(WireModel):
    """A node of a working copy: what the editor needs to draw the outline and to move nodes around."""

    type: str
    disabled: Opt[bool] = MISSING
    settings: dict[str, Any]
    blocks: Opt[dict[NodeId, "DraftNode"]] = MISSING
    blockOrder: Opt[list[NodeId]] = MISSING

    @model_validator(mode="after")
    def _order_names_every_block(self) -> "DraftNode":
        blocks = {} if self.blocks is MISSING else self.blocks
        order = [] if self.blockOrder is MISSING else self.blockOrder
        if not _orders_all(blocks, order):
            raise ValueError("blockOrder must name every block once")
        return self


class BuilderDraft(WireModel):
    """A document's working copy. One that is not this shape is refused, rather than half-drawn and saved mangled."""

    settings: Opt[dict[str, Any]] = MISSING
    sections: dict[NodeId, DraftNode]
    order: list[NodeId]

    @model_validator(mode="after")
    def _order_names_every_section(self) -> "BuilderDraft":
        if not _orders_all(self.sections, self.order):
            raise ValueError("order must name every section once")
        return self


# A working copy's translations: `[locale][node id][JSON pointer]`, the document's own settings under `@document`.
BuilderOverlay = dict[
    Annotated[str, Field(min_length=2, max_length=15)],
    dict[NodeId | Literal["@document"], dict[Annotated[str, StringConstraints(pattern="^/")], Any]],
]


class BuilderDraftWrite(WireModel):
    draft: BuilderDraft
    i18n: BuilderOverlay


class BuilderDraftSave(BuilderDraftWrite):
    """The whole working copy.

    `assistant` marks what the person kept of the assistant's proposal: Django keeps the draft it replaces as a version
    and credits the new one to the assistant.
    """

    assistant: Opt[bool] = MISSING


class BuilderStorefrontUnavailable(WireModel):
    """Django's 503 when it has no catalogue to check a save against: nothing was saved."""

    code: Literal["storefront_unavailable"]
    detail: str


# --- the preview and its links ---


def _drawn_together(documents: dict[str, Any]) -> dict[str, Any]:
    if len(documents) > BUILDER_PREVIEW_MAX_DOCUMENTS:
        raise ValueError(f"At most {BUILDER_PREVIEW_MAX_DOCUMENTS} documents")
    if sum(map(is_page_document, documents)) != 1:
        raise ValueError("Exactly one page or template")
    return documents


class BuilderPreviewRequest(WireModel):
    """The working copies the preview draws: the one page or template shown, and the section groups around it."""

    documents: Annotated[dict[DocumentKey, BuilderDraftWrite], AfterValidator(_drawn_together)]


class BuilderPreviewLinkParams(WireModel):
    id: RecordId


class BuilderPreviewLinkWrite(WireModel):
    """The documents to freeze behind a link, and the draft revisions the person reviewed."""

    documents: Annotated[list[DocumentKey], Field(min_length=1, max_length=BUILDER_PREVIEW_MAX_DOCUMENTS)]
    note: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    revisions: dict[str, Annotated[int, Field(ge=0)]]


class BuilderShareParams(WireModel):
    """The token of a share link, as Django mints them (URL-safe base64)."""

    token: Annotated[str, StringConstraints(pattern=r"^[0-9A-Za-z_-]{20,128}$")]


class BuilderShareQuery(WireModel):
    page: PageKey


class BuilderBrandGuideHistoryParams(WireModel):
    id: RecordId
