"""The right of withdrawal: what an order can still be withdrawn from, and the statement itself."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas.django import (
    CreateOrderWithdrawalBody,
    CreateOrderWithdrawalResponse,
    LookupOrderWithdrawalBody,
    LookupOrderWithdrawalResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/orders/withdrawal")


@router.post("")
async def create_withdrawal(ctx: Ctx) -> Any:
    """Send a withdrawal statement.

    A guest names the order by number and email and sends no session. A signed-in owner sends no email, so the session
    is required: one that ended answers 401, the sign-in path, and not Django's 400 for a missing email.
    """
    body = await validated_body(ctx, CreateOrderWithdrawalBody)
    access_token = None if body.get("email") else await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/order/withdrawal",
        method="POST",
        body=body,
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, CreateOrderWithdrawalResponse)


@router.post("/lookup")
async def look_up_withdrawal(ctx: Ctx) -> Any:
    """What a guest's order can still be withdrawn from, opened by its number and the email it was placed with.

    No session is sent: an account's order never opens this way.
    """
    body = await validated_body(ctx, LookupOrderWithdrawalBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/order/withdrawal/lookup",
        method="POST",
        body=body,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, LookupOrderWithdrawalResponse)
