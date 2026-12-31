"""The social accounts linked to the shopper's."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/account/providers", tags=["allauth"])

_PATH = "/account/providers"


@router.get("")
@all_auth_handler()
async def list_provider_accounts(ctx: Ctx) -> Any:
    response = await ask_all_auth(ctx, _PATH)
    return parse_data_as(response, allauth.GetAllauthAppV1AccountProvidersResponse)


@router.delete("")
@all_auth_handler(forward_all_auth_flow)
async def disconnect_provider_account(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.DeleteAllauthAppV1AccountProvidersBody)
    response = await ask_all_auth(ctx, _PATH, method="DELETE", body=body)
    return parse_data_as(response, allauth.DeleteAllauthAppV1AccountProvidersResponse)
