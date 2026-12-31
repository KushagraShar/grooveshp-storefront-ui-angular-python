"""Sign-in and sign-up with a social provider's token."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.marketing_opt_out import marketing_opt_out_headers
from app.core.meta_capi import ad_consent_headers
from app.core.referral import referral_headers
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/provider", tags=["allauth"])


@router.post("/token")
@all_auth_handler(forward_all_auth_flow)
async def authenticate_by_provider_token(ctx: Ctx) -> Any:
    """Hand the provider's token to allauth. It may make the account with no form at all.

    So this one also says what the visitor allows of advertising and, from the browser's cookie, of marketing email.
    """
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthProviderTokenBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/provider/token",
        allauth.PostAllauthAppV1AuthProviderTokenResponse,
        body=body,
        headers={**ad_consent_headers(ctx), **referral_headers(ctx), **marketing_opt_out_headers(ctx)},
    )


@router.post("/signup")
@all_auth_handler(forward_all_auth_flow)
async def complete_provider_signup(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthProviderSignupBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/provider/signup",
        allauth.PostAllauthAppV1AuthProviderSignupResponse,
        body=body,
        headers={**referral_headers(ctx), **marketing_opt_out_headers(ctx, body.get("marketing_opt_out"))},
    )
