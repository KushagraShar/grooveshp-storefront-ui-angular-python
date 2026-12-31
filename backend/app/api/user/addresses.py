"""The signed-in shopper's saved addresses."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_body, validated_query
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/user/addresses", tags=["user"])


def _address_url(address_id: str | int, action: str = "") -> str:
    return f"{get_settings().api_base_url}/user/address/{address_id}{action}"


@router.get("")
async def list_addresses(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, django.ListUserAddressQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/user/address", query=query, headers=bearer(access_token)
    )
    return parse_data_as(response, django.ListUserAddressResponse)


@router.post("")
async def create_address(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.CreateUserAddressBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/user/address", method="POST", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, django.CreateUserAddressResponse)


@router.get("/{id}")
async def get_address(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.GetUserAccountAddressesPath)
    response = await backend_fetch(ctx)(_address_url(params["id"]), headers=bearer(access_token))
    return parse_data_as(response, django.UserAddressDetail)


@router.put("/{id}")
async def update_address(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.UpdateUserAddressBody)
    params = await router_params(ctx, django.UpdateUserAddressPath)
    response = await backend_fetch(ctx)(
        _address_url(params["id"]), method="PUT", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, django.UpdateUserAddressResponse)


@router.delete("/{id}")
async def delete_address(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.DestroyUserAddressPath)
    response = await backend_fetch(ctx)(_address_url(params["id"]), method="DELETE", headers=bearer(access_token))
    return parse_data_as(response, django.DestroyUserAddressResponse)


@router.post("/{id}/set-main")
async def set_main_address(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.SetMainUserAddressPath)
    response = await backend_fetch(ctx)(
        _address_url(params["id"], "/set_main"), method="POST", headers=bearer(access_token)
    )
    return parse_data_as(response, django.SetMainUserAddressResponse)
