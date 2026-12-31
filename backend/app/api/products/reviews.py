"""Product reviews."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.error import FetchError
from app.core.parser import parse_data_as
from app.core.store_feature import event_store_feature, require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    CreateProductReviewBody,
    CreateProductReviewQuery,
    CreateProductReviewResponse,
    DestroyProductReviewPath,
    GetUserProductReviewPath,
    ListProductReviewQuery,
    ListProductReviewResponse,
    PartialUpdateProductReviewBody,
    PartialUpdateProductReviewPath,
    PartialUpdateProductReviewQuery,
    PartialUpdateProductReviewResponse,
    ProductReviewDetail,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/products/reviews")


@router.get("")
async def list_reviews(ctx: Ctx) -> Any:
    require_store_feature(ctx, "productReviews")
    query = await validated_query(ctx, ListProductReviewQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/review",
        query=query,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductReviewResponse)


@router.post("")
async def create_review(ctx: Ctx) -> Any:
    require_store_feature(ctx, "productReviews")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, CreateProductReviewBody)
    query = await validated_query(ctx, CreateProductReviewQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/review",
        method="POST",
        body=body,
        query=query,
        headers=bearer(access_token),
    )
    return parse_data_as(response, CreateProductReviewResponse)


@router.patch("/{id}")
async def update_review(ctx: Ctx) -> Any:
    require_store_feature(ctx, "productReviews")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, PartialUpdateProductReviewBody)
    params = await router_params(ctx, PartialUpdateProductReviewPath)
    query = await validated_query(ctx, PartialUpdateProductReviewQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/review/{params['id']}",
        method="PATCH",
        body=body,
        query=query,
        headers=bearer(access_token),
    )
    return parse_data_as(response, PartialUpdateProductReviewResponse)


@router.delete("/{id}")
async def delete_review(ctx: Ctx) -> None:
    require_store_feature(ctx, "productReviews")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, DestroyProductReviewPath)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/review/{params['id']}",
        method="DELETE",
        headers=bearer(access_token),
    )


@router.get("/{id}/user-product-review")
async def get_user_product_review(ctx: Ctx) -> Any:
    """The signed-in shopper's own review of a product, or nothing."""
    access_token = await require_all_auth_access_token(ctx)
    # A store without reviews holds none, the answer Django's 404 gives below, and Django is not
    # asked for it.
    if not event_store_feature(ctx, "productReviews"):
        return None
    params = await router_params(ctx, GetUserProductReviewPath)
    try:
        response = await backend_fetch(ctx)(
            f"{get_settings().api_base_url}/product/review/{params['id']}/user_product_review",
            headers=bearer(access_token),
        )
    except FetchError as error:
        # The expected "no review of this product" answer. Anything else must not be silently
        # presented as one.
        if error.status == 404:
            return None
        raise
    return parse_data_as(response, ProductReviewDetail)
