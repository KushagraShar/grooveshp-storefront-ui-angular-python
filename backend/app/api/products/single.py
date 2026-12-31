"""One product, and what its page shows beside it.

The module is named to come after its siblings: `app/main.py` includes them by name, and `/api/products/{id}` would
take `/api/products/search`.
"""

import re
from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.django_limits import COUNT_LIMIT_MS
from app.core.error import HttpError
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.raw_query import canonical_query, query_json
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_query
from app.schemas.django import (
    ApiV1RecommendationsRetrieveQuery,
    ApiV1RecommendationsRetrieveResponse,
    IncrementProductViewsPath,
    ListProductImagesPath,
    ListProductImagesQuery,
    ListProductImagesResponse,
    ListProductPriceHistoryPath,
    ListProductPriceHistoryResponse,
    ListProductReviewsPath,
    ListProductReviewsQuery,
    ListProductReviewsResponse,
    ListProductVariantsPath,
    ListProductVariantsResponse,
    RetrieveProductPath,
    RetrieveProductResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/products/{id}")

_MAX_AGE = 60 * 10
_STALE_MAX_AGE = 60 * 60

_POSITIVE_INTEGER = re.compile(r"0*[1-9][0-9]*")


def _id(ctx: RequestContext) -> str:
    return ctx.path_params["id"]


@router.get("")
@cached_route(
    name="ProductDetailViewSet",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-detail:{_id(ctx)}"),
)
async def get_product(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    params = await router_params(ctx, RetrieveProductPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/{params['id']}",
        headers=create_headers(ctx),
    )
    return parse_data_as(response, RetrieveProductResponse)


@router.get("/images")
@cached_route(
    name="ProductImagesViewSet",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-images:{_id(ctx)}:{query_json(ctx)}"),
)
async def list_product_images(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    params = await router_params(ctx, ListProductImagesPath)
    query = await validated_query(ctx, ListProductImagesQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/{params['id']}/images",
        query=query,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductImagesResponse)


@router.get("/price-history")
@cached_route(
    # Django purges `product-price-history` with the products surface whenever a price is recorded.
    name="product-price-history",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-price-history:{_id(ctx)}"),
)
async def list_product_price_history(ctx: Ctx) -> Any:
    """Every period the product's consumer price held, oldest first, for the page's price trend."""
    require_store_feature(ctx, "catalogue", "priceHistory")
    params = await router_params(ctx, ListProductPriceHistoryPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/{params['id']}/price-history",
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductPriceHistoryResponse)


@router.get("/recommendations")
@cached_route(
    # Django's `recommendations` surface purges this name when a product, a curated relation or a
    # slot changes, so the TTL only bounds a missed purge.
    name="productRecommendations",
    max_age=60 * 60,
    stale_max_age=60 * 60 * 24,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"recommendations:{_id(ctx)}:{request_locale(ctx)}:{canonical_query(ctx)}"),
)
async def list_product_recommendations(ctx: Ctx) -> Any:
    """The suggestions seeded with this product, the same for every viewer.

    What is per viewer is applied elsewhere: wholesale prices in the browser, and the impression by
    the strip itself when it is shown (Django writes no event on this read).
    """
    require_store_feature(ctx, "productSuggestions")
    seed = _id(ctx)
    if not _POSITIVE_INTEGER.fullmatch(seed):
        raise HttpError(400, status_text="Bad Request")
    query = await validated_query(ctx, ApiV1RecommendationsRetrieveQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/recommendations",
        query={**query, "seed": int(seed)},
    )
    return parse_data_as(response, ApiV1RecommendationsRetrieveResponse)


@router.get("/reviews")
@cached_route(
    name="ProductReviewsViewSet",
    # An hour: Django's `products` surface purges this name on a review or product write, so the TTL
    # only bounds a missed purge.
    max_age=60 * 60,
    stale_max_age=60 * 60 * 24,
    swr=True,
    # The query is part of the key: two sorts or two pages of one product are different answers.
    key=lambda ctx: tenant_cache_key(ctx, f"product-reviews:{_id(ctx)}:{query_json(ctx)}"),
)
async def list_product_reviews(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue", "productReviews")
    params = await router_params(ctx, ListProductReviewsPath)
    query = await validated_query(ctx, ListProductReviewsQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/{params['id']}/reviews",
        query=query,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductReviewsResponse)


@router.get("/variants")
@cached_route(
    # In no Django purge surface, so it stays short.
    name="ProductVariantsViewSet",
    max_age=_MAX_AGE,
    stale_max_age=_STALE_MAX_AGE,
    swr=True,
    key=lambda ctx: tenant_cache_key(ctx, f"product-variants:{_id(ctx)}"),
)
async def list_product_variants(ctx: Ctx) -> Any:
    require_store_feature(ctx, "catalogue")
    params = await router_params(ctx, ListProductVariantsPath)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/{params['id']}/variants",
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ListProductVariantsResponse)


@router.post("/update-view-count")
async def update_view_count(ctx: Ctx) -> None:
    """Count a product view.

    The caller fires and forgets, so a counted view answers 204 with no body, whatever Django's
    success carries. A refusal (the throttle's 429) passes through with Django's status and body.
    ``backend_fetch`` relays the visitor's identity, which Django throttles view counting by.
    """
    require_store_feature(ctx, "catalogue")
    params = await router_params(ctx, IncrementProductViewsPath)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/product/{params['id']}/update_view_count",
        method="POST",
        timeout=COUNT_LIMIT_MS,
    )
