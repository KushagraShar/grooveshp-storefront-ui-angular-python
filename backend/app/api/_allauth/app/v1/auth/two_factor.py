"""The second factor (`2fa`): the last step of a sign-in, or the proof that it is still the shopper."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/2fa", tags=["allauth"])


@router.post("/authenticate")
@all_auth_handler(forward_all_auth_flow)
async def authenticate(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1Auth2FaAuthenticateBody)
    return await ask_and_keep_session(
        ctx, "/auth/2fa/authenticate", allauth.PostAllauthAppV1Auth2FaAuthenticateResponse, body=body
    )


@router.post("/reauthenticate")
@all_auth_handler(forward_all_auth_flow)
async def reauthenticate(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1Auth2FaReauthenticateBody)
    return await ask_and_keep_session(
        ctx, "/auth/2fa/reauthenticate", allauth.PostAllauthAppV1Auth2FaReauthenticateResponse, body=body
    )
