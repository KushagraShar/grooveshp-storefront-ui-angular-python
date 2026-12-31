"""The email addresses of the shopper's account.

allauth also takes a new address here from a visitor whose sign-up waits for its emailed code.
"""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth
from app.core.auth import process_all_auth_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/account/email", tags=["allauth"])

_PATH = "/account/email"


@router.get("")
@all_auth_handler()
async def list_email_addresses(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, _PATH)
    return parse_data_as(response, allauth.GetAllauthAppV1AccountEmailResponse)


@router.post("")
@all_auth_handler(forward_all_auth_flow)
async def add_email_address(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AccountEmailBody)
    response = await ask_all_auth(ctx, _PATH, method="POST", body=body)
    return parse_data_as(response, allauth.PostAllauthAppV1AccountEmailResponse)


@router.put("")
@all_auth_handler(forward_all_auth_flow)
async def resend_email_verification(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PutAllauthAppV1AccountEmailBody)
    response = await ask_all_auth(ctx, _PATH, method="PUT", body=body)
    return parse_data_as(response, allauth.PutAllauthAppV1AccountEmailResponse)


@router.patch("")
@all_auth_handler(forward_all_auth_flow)
async def make_email_address_primary(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PatchAllauthAppV1AccountEmailBody)
    response = await ask_all_auth(ctx, _PATH, method="PATCH", body=body)
    addresses = parse_data_as(response, allauth.PatchAllauthAppV1AccountEmailResponse)
    # A new primary address is a new email: Django ends the account's tokens and answers this session with a new one.
    # `data` is left out: here it is the list of addresses, not the account.
    await process_all_auth_session(ctx, {"status": addresses["status"], "meta": addresses.get("meta")})
    return addresses


@router.delete("")
@all_auth_handler(forward_all_auth_flow)
async def remove_email_address(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.DeleteAllauthAppV1AccountEmailBody)
    response = await ask_all_auth(ctx, _PATH, method="DELETE", body=body)
    return parse_data_as(response, allauth.DeleteAllauthAppV1AccountEmailResponse)
