"""Sign-up with an email address and a password."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.marketing_opt_out import marketing_opt_out_headers
from app.core.referral import referral_headers
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/signup", tags=["allauth"])


@router.post("")
@all_auth_handler(forward_all_auth_flow)
async def sign_up(ctx: Ctx) -> Any:
    """Begin a sign-up. Verification is mandatory, so this answers the pending `verify_email` flow and no account.

    The code makes the account (`email/verify`), which is why advertising consent is not sent here.
    """
    ctx.log.set(auth={"method": "signup"})
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthSignupBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/signup",
        allauth.PostAllauthAppV1AuthSignupResponse,
        body=body,
        headers={**referral_headers(ctx), **marketing_opt_out_headers(ctx, body.get("marketing_opt_out"))},
    )
