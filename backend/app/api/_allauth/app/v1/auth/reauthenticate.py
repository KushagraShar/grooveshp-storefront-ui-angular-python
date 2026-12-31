"""The proof that it is still the shopper, asked before a sensitive change: the password, or a code by email."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/reauthenticate", tags=["allauth"])


@router.post("")
@all_auth_handler(forward_all_auth_flow)
async def reauthenticate(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthReauthenticateBody)
    return await ask_and_keep_session(
        ctx, "/auth/reauthenticate", allauth.PostAllauthAppV1AuthReauthenticateResponse, body=body
    )


@router.post("/code/request")
@all_auth_handler(forward_all_auth_flow)
async def request_reauthentication_code(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthReauthenticateCodeRequestBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/reauthenticate/code/request",
        allauth.PostAllauthAppV1AuthReauthenticateCodeRequestResponse,
        body=body,
    )


@router.post("/code/confirm")
@all_auth_handler(forward_all_auth_flow)
async def confirm_reauthentication_code(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthReauthenticateCodeConfirmBody)
    return await ask_and_keep_session(
        ctx,
        "/auth/reauthenticate/code/confirm",
        allauth.PostAllauthAppV1AuthReauthenticateCodeConfirmResponse,
        body=body,
    )


@router.post("/code/resend")
@all_auth_handler(forward_all_auth_flow)
async def resend_reauthentication_code(ctx: Ctx) -> Any:
    return await ask_and_keep_session(
        ctx, "/auth/reauthenticate/code/resend", allauth.PostAllauthAppV1AuthReauthenticateCodeResendResponse
    )
