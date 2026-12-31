"""The signed-in shopper's favourite products."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    CreateProductFavouriteBody,
    CreateProductFavouriteQuery,
    CreateProductFavouriteResponse,
    DestroyProductFavouritePath,
    GetProductFavouritesByProductsBody,
    GetProductFavouritesByProductsResponse,
    ListProductFavouriteQuery,
    ListProductFavouriteResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/products/favourites")


@router.get("")
async def list_favourites(ctx: Ctx) -> Any:
    require_store_feature(ctx, "favourites")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, ListProductFavouriteQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/favourite",
        query=query,
        headers=bearer(access_token),
    )
    return parse_data_as(response, ListProductFavouriteResponse)


@router.post("")
async def create_favourite(ctx: Ctx) -> Any:
    require_store_feature(ctx, "favourites")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, CreateProductFavouriteBody)
    query = await validated_query(ctx, CreateProductFavouriteQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/favourite",
        method="POST",
        body=body,
        query=query,
        headers=bearer(access_token),
    )
    return parse_data_as(response, CreateProductFavouriteResponse)


@router.post("/favourites-by-products")
async def favourites_by_products(ctx: Ctx) -> Any:
    """Which of the products named are favourites: what the hearts of a page are drawn from."""
    require_store_feature(ctx, "favourites")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, GetProductFavouritesByProductsBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/favourite/favourites_by_products",
        method="POST",
        body=body,
        headers=bearer(access_token),
    )
    return parse_data_as(response, GetProductFavouritesByProductsResponse)


@router.delete("/{id}")
async def delete_favourite(ctx: Ctx) -> None:
    require_store_feature(ctx, "favourites")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, DestroyProductFavouritePath)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/favourite/{params['id']}",
        method="DELETE",
        headers=bearer(access_token),
    )
