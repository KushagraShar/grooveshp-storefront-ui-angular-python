"""Sign-in by a code sent by email."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.referral import referral_headers
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/code", tags=["allauth"])


@router.post("/request")
@all_auth_handler(forward_all_auth_flow)
async def request_login_code(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthCodeRequestBody)
    # The document gives this operation no 2xx: allauth says "code sent, now confirm it" as a 401 with a pending
    # `login_by_code` flow, which is forwarded so the client goes on to that step.
    return await ask_all_auth(ctx, "/auth/code/request", method="POST", body=body)


@router.post("/confirm")
@all_auth_handler(forward_all_auth_flow)
async def confirm_login_code(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthCodeConfirmBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/code/confirm",
        allauth.PostAllauthAppV1AuthCodeConfirmResponse,
        body=body,
        headers=referral_headers(ctx),
    )


@router.post("/resend")
@all_auth_handler(forward_all_auth_flow)
async def resend_login_code(ctx: Ctx) -> Any:
    """Send the code again. A 409 (nothing pending, or no resends left) sends the client back to the request step."""
    return await ask_and_keep_session(ctx, "/auth/code/resend", allauth.PostAllauthAppV1AuthCodeResendResponse)
