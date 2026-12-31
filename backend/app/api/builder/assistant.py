"""The editor's AI assistant. Staff only; what it answers is written by the agent gateway (`ask_gateway`)."""

from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.builder.assistant import ask_gateway
from app.builder.session import require_builder_staff
from app.builder.staff_api import staff_api
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.read_capped_json import read_capped_json
from app.core.validation import validate_request
from app.schemas.builder_assistant import AssistantPlanRequest, AssistantRequest
from app.schemas.django import ApiV1BuilderAssistantRetrieveResponse
from app.shared.constants.builder_assistant import BUILDER_ASSISTANT_BODY_MAX_BYTES, BUILDER_REFERENCE_BODY_BYTES

router = APIRouter(prefix="/api/builder/assistant")


@router.get("")
async def get_assistant_state(ctx: Ctx) -> Any:
    """Whether the store has an assistant and budget left, as this staff member's role sees it."""
    return parse_data_as(await staff_api(ctx).fetch("/builder/assistant"), ApiV1BuilderAssistantRetrieveResponse)


@router.post("")
async def ask_assistant(ctx: Ctx) -> Response:
    """One turn: a stream of `delta`, `tool`, `proposal`, `ideas`, `error` and `done` events, or a JSON refusal."""
    headers = require_builder_staff(ctx).headers
    sent = await read_capped_json(ctx, BUILDER_ASSISTANT_BODY_MAX_BYTES)
    return await ask_gateway(ctx, "/builder/assistant", headers, validate_request(sent, AssistantRequest))


@router.post("/plan")
async def plan_page(ctx: Ctx) -> Response:
    """Read a design (pictures of a page, an HTML file) into a page's plan, for the person to confirm.

    The design is in no log and in no refusal: a failed check names the field, never its value.
    """
    headers = require_builder_staff(ctx).headers
    sent = await read_capped_json(ctx, BUILDER_REFERENCE_BODY_BYTES)
    return await ask_gateway(ctx, "/builder/assistant/plan", headers, validate_request(sent, AssistantPlanRequest))
