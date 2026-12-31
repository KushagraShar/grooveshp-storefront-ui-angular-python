"""A forgotten password: ask for the email, check its key, choose a new one."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.parser import parse_data_as
from app.core.referral import referral_headers
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/password", tags=["allauth"])

_RESET_KEY_HEADER = "X-Password-Reset-Key"


@router.post("/request")
@all_auth_handler(forward_all_auth_flow)
async def request_password_reset(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthPasswordRequestBody)
    response = await ask_all_auth(ctx, "/auth/password/request", method="POST", body=body)
    return parse_data_as(response, allauth.PostAllauthAppV1AuthPasswordRequestResponse)


@router.get("/reset")
@all_auth_handler()
async def get_password_reset(ctx: Ctx) -> Any:
    """What the emailed key resets: a header, never the address, where logs and history would keep it."""
    key = ctx.header(_RESET_KEY_HEADER)
    response = await ask_all_auth(ctx, "/auth/password/reset", headers={_RESET_KEY_HEADER: key} if key else None)
    return parse_data_as(response, allauth.GetAllauthAppV1AuthPasswordResetResponse)


@router.post("/reset")
@all_auth_handler(forward_all_auth_flow)
async def reset_password(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthPasswordResetBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/password/reset",
        allauth.PostAllauthAppV1AuthPasswordResetResponse,
        body=body,
        headers=referral_headers(ctx),
    )
