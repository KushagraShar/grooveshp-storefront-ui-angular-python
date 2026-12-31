"""What the editor's AI assistant is asked: the agent gateway reads these as its own request bodies."""

from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StringConstraints, ValidationInfo, field_validator, model_validator

from app.schemas.base import MISSING, Opt, WireModel
from app.schemas.builder import BuilderDraftWrite, DocumentKey, NodeId
from app.shared.constants.builder_assistant import (
    BUILDER_ASSISTANT_HISTORY_MAX,
    BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH,
    BUILDER_ASSISTANT_TURN_MAX_LENGTH,
    BUILDER_REFERENCE_HTML_BYTES,
    BUILDER_REFERENCE_IMAGE_BYTES,
    BUILDER_REFERENCE_MAX_IMAGES,
)

Message = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH)
]
EditorLocale = Annotated[str, Field(min_length=2, max_length=15)]


class AssistantTurn(WireModel):
    """One earlier turn of the conversation, which the editor holds and sends back with every ask."""

    role: Literal["user", "assistant"]
    text: Annotated[str, Field(max_length=BUILDER_ASSISTANT_TURN_MAX_LENGTH)]


class PlannedSection(WireModel):
    type: Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_]*$")]
    intent: str
    textsSeen: list[str]
    layoutNotes: str


class Unmatched(WireModel):
    what: str
    why: str


class AssistantPlan(WireModel):
    """A page's plan as the assistant read it off a design, and as the person confirmed it."""

    textsAreMine: bool
    sections: list[PlannedSection]
    unmatched: list[Unmatched]


class AssistantRequest(WireModel):
    """`POST /api/builder/assistant`.

    `document` is the editor's working copy, unsaved edits included; `nodeId` the selected node, `None` for the whole
    document; `locale` the language of the assistant's own words; `plan` what a `change` builds from.
    """

    documentKey: DocumentKey
    document: BuilderDraftWrite
    # Before `nodeId` and `plan`, whose rules read it.
    mode: Literal["change", "ideas"]
    nodeId: NodeId | None
    message: Message
    history: Annotated[list[AssistantTurn], Field(max_length=BUILDER_ASSISTANT_HISTORY_MAX)]
    locale: EditorLocale
    plan: Opt[AssistantPlan] = MISSING

    @field_validator("nodeId")
    @classmethod
    def _ideas_are_for_a_node(cls, node_id: str | None, info: ValidationInfo) -> str | None:
        if node_id is None and info.data.get("mode") == "ideas":
            raise ValueError("ideas need a selected node")
        return node_id

    @field_validator("plan")
    @classmethod
    def _only_a_change_has_a_plan(cls, plan: AssistantPlan, info: ValidationInfo) -> AssistantPlan:
        if info.data.get("mode") == "ideas":
            raise ValueError("only a change builds a plan")
        return plan


def _within_html_cap(html: str) -> str:
    if len(html.encode()) > BUILDER_REFERENCE_HTML_BYTES:
        raise ValueError("the HTML is too large")
    return html


class ReferenceImage(WireModel):
    mediaType: Literal["image/png", "image/jpeg"]
    # Base64 writes 3 bytes in 4 characters, padding included.
    data: Annotated[str, Field(min_length=1, max_length=-(-BUILDER_REFERENCE_IMAGE_BYTES // 3) * 4)]


class BuilderReference(WireModel):
    """The design a page is planned from: pictures of it, top to bottom, and one HTML file's text (`""` for none)."""

    images: Annotated[list[ReferenceImage], Field(max_length=BUILDER_REFERENCE_MAX_IMAGES)]
    html: Annotated[str, AfterValidator(_within_html_cap)]
    textsAreMine: bool

    @model_validator(mode="after")
    def _holds_a_design(self) -> "BuilderReference":
        if not self.images and not self.html:
            raise ValueError("a design needs a picture or an HTML file")
        return self


class AssistantPlanRequest(WireModel):
    """`POST /api/builder/assistant/plan`: a design to read into a page's plan. Nothing is written."""

    documentKey: DocumentKey
    mode: Literal["plan"]
    message: Message
    references: BuilderReference
    locale: EditorLocale


class AssistantUnavailable(WireModel):
    """The gateway's one documented 5xx before the stream: Redis or Django could not be asked, so nothing was spent."""

    error: str
    code: Literal["unavailable"]
