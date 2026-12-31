"""The signed-in shopper's orders, and one order by its uuid."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers, get_all_auth_access_token, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.parser import parse_data_as
from app.core.validation import router_params, validated_query
from app.schemas.django import (
    ListMyOrdersQuery,
    ListMyOrdersResponse,
    ListOrderQuery,
    ListOrderResponse,
    RetrieveOrderByUuidPath,
    RetrieveOrderByUuidResponse,
)
from app.schemas.orders import OrderLanguageQuery
from app.settings import get_settings

router = APIRouter(prefix="/api/orders")


async def _list(ctx: RequestContext, path: str, query_model: Any, response_model: Any) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, query_model)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}{path}",
        query=query,
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, response_model)


@router.get("")
async def list_orders(ctx: Ctx) -> Any:
    return await _list(ctx, "/order", ListOrderQuery, ListOrderResponse)


@router.get("/my-orders")
async def list_my_orders(ctx: Ctx) -> Any:
    return await _list(ctx, "/order/my_orders", ListMyOrdersQuery, ListMyOrdersResponse)


@router.get("/uuid/{uuid}")
async def get_order_by_uuid(ctx: Ctx) -> Any:
    """An order by its unguessable uuid, whose possession is all a guest needs to see it."""
    access_token = await get_all_auth_access_token(ctx)
    params = await router_params(ctx, RetrieveOrderByUuidPath)
    query = await validated_query(ctx, OrderLanguageQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/order/uuid/{params['uuid']}",
        query={"language_code": query.get("languageCode") or None},
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, RetrieveOrderByUuidResponse)
