"""The code that proves an email address: the last step of a sign-up, or of a change of address."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.meta_capi import ad_consent_headers
from app.core.referral import referral_headers
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/email/verify", tags=["allauth"])


@router.post("")
@all_auth_handler(forward_all_auth_flow)
async def verify_email(ctx: Ctx) -> Any:
    """Confirm the address. This makes the account of a sign-up, so it says what the visitor allows of advertising."""
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthEmailVerifyBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/email/verify",
        allauth.PostAllauthAppV1AuthEmailVerifyResponse,
        body=body,
        headers={**ad_consent_headers(ctx), **referral_headers(ctx)},
    )


@router.post("/resend")
@all_auth_handler(forward_all_auth_flow)
async def resend_email_code(ctx: Ctx) -> Any:
    return await ask_and_keep_session(
        ctx, "/auth/email/verify/resend", allauth.PostAllauthAppV1AuthEmailVerifyResendResponse
    )
