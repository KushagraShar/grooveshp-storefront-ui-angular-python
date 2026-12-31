"""The shopper's second factors: authenticator app, recovery codes, security keys and passkeys."""

from typing import Any, Literal

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth
from app.core.context import Ctx
from app.core.error import FetchError, forward_all_auth_flow, is_all_auth_error
from app.core.parser import parse_data_as
from app.core.validation import validated_body, validated_query
from app.schemas import allauth
from app.schemas.all_auth_totp_svg import TotpSvgSetup
from app.schemas.base import MISSING, Opt, WireModel

router = APIRouter(prefix="/api/_allauth/app/v1/account/authenticators", tags=["allauth"])

_PATH = "/account/authenticators"


class WebauthnOptionsQuery(WireModel):
    passwordless: Opt[Literal["true", "false"]] = MISSING


def _is_setup(error: FetchError) -> bool:
    """Whether Django refused with what to enrol an authenticator with: the 404 of a shopper who has none."""
    return is_all_auth_error(error) and error.data["status"] == 404


@router.get("")
@all_auth_handler()
async def list_authenticators(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, _PATH)
    return parse_data_as(response, allauth.GetAllauthAppV1AccountAuthenticatorsResponse)


@router.get("/recovery-codes")
@all_auth_handler()
async def get_recovery_codes(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, f"{_PATH}/recovery-codes")
    return parse_data_as(response, allauth.GetAllauthAppV1AccountAuthenticatorsRecoveryCodesResponse)


@router.post("/recovery-codes")
@all_auth_handler(forward_all_auth_flow)
async def generate_recovery_codes(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, f"{_PATH}/recovery-codes", method="POST")
    return parse_data_as(response, allauth.PostAllauthAppV1AccountAuthenticatorsRecoveryCodesResponse)


@router.get("/totp")
@all_auth_handler()
async def get_totp(ctx: Ctx) -> Any:
    try:
        response = await ask_all_auth(ctx, f"{_PATH}/totp")
    except FetchError as error:
        if _is_setup(error):
            return error.data
        raise
    return parse_data_as(response, allauth.GetAllauthAppV1AccountAuthenticatorsTotpResponse)


@router.post("/totp")
@all_auth_handler(forward_all_auth_flow)
async def activate_totp(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AccountAuthenticatorsTotpBody)
    response = await ask_all_auth(ctx, f"{_PATH}/totp", method="POST", body=body)
    return parse_data_as(response, allauth.PostAllauthAppV1AccountAuthenticatorsTotpResponse)


@router.delete("/totp")
@all_auth_handler(forward_all_auth_flow)
async def deactivate_totp(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, f"{_PATH}/totp", method="DELETE")
    return parse_data_as(response, allauth.DeleteAllauthAppV1AccountAuthenticatorsTotpResponse)


@router.get("/totp/svg")
@all_auth_handler()
async def get_totp_svg(ctx: Ctx) -> Any:
    try:
        response = await ask_all_auth(ctx, f"{_PATH}/totp/svg")
    except FetchError as error:
        if _is_setup(error):
            return parse_data_as(error.data, TotpSvgSetup)
        raise
    return parse_data_as(response, allauth.GetAllauthAppV1AccountAuthenticatorsTotpSvgResponse)


@router.get("/webauthn")
@all_auth_handler()
async def get_webauthn_creation_options(ctx: Ctx) -> Any:
    query = await validated_query(ctx, WebauthnOptionsQuery)
    # allauth asks for a passkey when the parameter is PRESENT, whatever its value (`"passwordless" in request.GET`),
    # so a security key must not send it at all.
    passkey = {"passwordless": ""} if query.get("passwordless") == "true" else None
    response = await ask_all_auth(ctx, f"{_PATH}/webauthn", query=passkey)
    return parse_data_as(response, allauth.GetAllauthAppV1AccountAuthenticatorsWebauthnResponse)


@router.post("/webauthn")
@all_auth_handler(forward_all_auth_flow)
async def add_webauthn(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AccountAuthenticatorsWebauthnBody)
    response = await ask_all_auth(ctx, f"{_PATH}/webauthn", method="POST", body=body)
    return parse_data_as(response, allauth.PostAllauthAppV1AccountAuthenticatorsWebauthnResponse)


@router.put("/webauthn")
@all_auth_handler(forward_all_auth_flow)
async def rename_webauthn(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PutAllauthAppV1AccountAuthenticatorsWebauthnBody)
    response = await ask_all_auth(ctx, f"{_PATH}/webauthn", method="PUT", body=body)
    return parse_data_as(response, allauth.PutAllauthAppV1AccountAuthenticatorsWebauthnResponse)


@router.delete("/webauthn")
@all_auth_handler(forward_all_auth_flow)
async def remove_webauthn(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.DeleteAllauthAppV1AccountAuthenticatorsWebauthnBody)
    response = await ask_all_auth(ctx, f"{_PATH}/webauthn", method="DELETE", body=body)
    return parse_data_as(response, allauth.DeleteAllauthAppV1AccountAuthenticatorsWebauthnResponse)
