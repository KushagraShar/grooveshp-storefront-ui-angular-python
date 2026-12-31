"""The right of withdrawal from a gift card's purchase.

Behind no store feature: the right outlives the store's selling of gift cards.
"""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas.django import (
    CreateGiftCardWithdrawalBody,
    CreateGiftCardWithdrawalResponse,
    LookupGiftCardWithdrawalBody,
    LookupGiftCardWithdrawalResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/giftcard/withdrawal")


async def _ask(ctx: RequestContext, path: str, body_model: Any, response_model: Any) -> Any:
    """A purchase made signed out is named by its number and email, and no session is sent.

    The signed-in buyer sends no email, so the session is required: one that ended answers 401, the sign-in path, and
    not Django's 400 for a missing email.
    """
    body = await validated_body(ctx, body_model)
    access_token = None if body.get("email") else await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/giftcard/withdrawal{path}",
        method="POST",
        body=body,
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, response_model)


@router.post("")
async def create_withdrawal(ctx: Ctx) -> Any:
    """Send a withdrawal statement, which blocks the card at once."""
    return await _ask(ctx, "", CreateGiftCardWithdrawalBody, CreateGiftCardWithdrawalResponse)


@router.post("/lookup")
async def look_up_withdrawal(ctx: Ctx) -> Any:
    """What a purchase can still be withdrawn from."""
    return await _ask(ctx, "/lookup", LookupGiftCardWithdrawalBody, LookupGiftCardWithdrawalResponse)
