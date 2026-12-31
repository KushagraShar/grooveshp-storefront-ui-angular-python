"""The feedback form."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.django import CreateFeedbackBody, CreateFeedbackResponse
from app.settings import get_settings

router = APIRouter()


@router.post("/api/feedback")
async def send_feedback(ctx: Ctx) -> Any:
    require_store_feature(ctx, "feedback")
    body = await validated_body(ctx, CreateFeedbackBody)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/feedback", method="POST", body=body)
    return parse_data_as(response, CreateFeedbackResponse)
