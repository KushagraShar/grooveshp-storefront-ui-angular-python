"""Passkeys and security keys: sign-in, second factor, re-authentication and sign-up.

Each GET answers the options the browser's credential call takes, each POST or PUT brings its answer back.
"""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.marketing_opt_out import marketing_opt_out_headers
from app.core.parser import parse_data_as
from app.core.referral import referral_headers
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/webauthn", tags=["allauth"])

_PATH = "/auth/webauthn"


@router.get("/authenticate")
@all_auth_handler()
async def get_authentication_options(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, f"{_PATH}/authenticate")
    return parse_data_as(response, allauth.GetAllauthAppV1AuthWebauthnAuthenticateResponse)


@router.post("/authenticate")
@all_auth_handler(forward_all_auth_flow)
async def authenticate(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthWebauthnAuthenticateBody)
    return await ask_and_keep_session(
        ctx, f"{_PATH}/authenticate", allauth.PostAllauthAppV1AuthWebauthnAuthenticateResponse, body=body
    )


@router.get("/login")
@all_auth_handler()
async def get_login_options(ctx: Ctx) -> Any:
    # A read that begins a flow: the session token of the pending sign-in comes with the options.
    return await ask_and_keep_session(
        ctx, f"{_PATH}/login", allauth.GetAllauthAppV1AuthWebauthnLoginResponse, method="GET"
    )


@router.post("/login")
@all_auth_handler(forward_all_auth_flow)
async def login(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthWebauthnLoginBody)
    return await ask_and_keep_session(
        ctx, f"{_PATH}/login", allauth.PostAllauthAppV1AuthWebauthnLoginResponse, body=body
    )


@router.get("/reauthenticate")
@all_auth_handler()
async def get_reauthentication_options(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, f"{_PATH}/reauthenticate")
    return parse_data_as(response, allauth.GetAllauthAppV1AuthWebauthnReauthenticateResponse)


@router.post("/reauthenticate")
@all_auth_handler(forward_all_auth_flow)
async def reauthenticate(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthWebauthnReauthenticateBody)
    return await ask_and_keep_session(
        ctx, f"{_PATH}/reauthenticate", allauth.PostAllauthAppV1AuthWebauthnReauthenticateResponse, body=body
    )


@router.get("/signup")
@all_auth_handler(forward_all_auth_flow)
async def get_signup_options(ctx: Ctx) -> Any:
    """The options a passkey sign-up registers a credential with; a conflict (no such step pending) is forwarded."""
    response = await ask_all_auth(ctx, f"{_PATH}/signup")
    return parse_data_as(response, allauth.GetAllauthAppV1AuthWebauthnSignupResponse)


@router.post("/signup")
@all_auth_handler(forward_all_auth_flow)
async def begin_signup(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthWebauthnSignupBody)
    # The document gives this operation no 2xx: allauth answers the 401 of the pending signup flow.
    return await ask_all_auth(
        ctx,
        f"{_PATH}/signup",
        method="POST",
        body=body,
        headers={**referral_headers(ctx), **marketing_opt_out_headers(ctx, body.get("marketing_opt_out"))},
    )


@router.put("/signup")
@all_auth_handler(forward_all_auth_flow)
async def complete_signup(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PutAllauthAppV1AuthWebauthnSignupBody)
    return await ask_and_keep_session(
        ctx, f"{_PATH}/signup", allauth.PutAllauthAppV1AuthWebauthnSignupResponse, method="PUT", body=body
    )
