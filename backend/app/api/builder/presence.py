"""Who else has a document open in the editor: a hint for a notice, never what decides a save. Staff only."""

from typing import Any

from fastapi import APIRouter

from app.builder.staff_api import staff_api
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas.django import ApiV1BuilderPresenceCreateBody, ApiV1BuilderPresenceCreateResponse

router = APIRouter(prefix="/api/builder/presence")


@router.post("")
async def beat(ctx: Ctx) -> Any:
    """The heartbeat: all the documents this person has open. Answers who else has each of them open."""
    api = staff_api(ctx)
    body = await validated_body(ctx, ApiV1BuilderPresenceCreateBody)
    response = await api.fetch("/builder/presence", method="POST", body=body)
    return parse_data_as(response, ApiV1BuilderPresenceCreateResponse)


@router.delete("")
async def leave(ctx: Ctx) -> None:
    """The editor was left: lets go of every document this person had open."""
    await staff_api(ctx).fetch("/builder/presence", method="DELETE")
