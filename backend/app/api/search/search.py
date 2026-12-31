"""The storefront's search: the palette, the guides, what is trending, and the clicks on a result."""

import asyncio
from collections.abc import Awaitable
from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.django_limits import COUNT_LIMIT_MS
from app.core.parser import parse_data_as
from app.core.raw_query import query_json, raw_param
from app.core.store_feature import event_store_feature, require_store_feature
from app.core.validation import validated_body, validated_query
from app.schemas.django import (
    ApiV1SearchBlogPostRetrieveQuery,
    ApiV1SearchClickCreateBody,
    ApiV1SearchProductRetrieveQuery,
    BlogPostMeiliSearchResponse,
    ListTrendingSearchesQuery,
    ListTrendingSearchesResponse,
    ProductMeiliSearchResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/search")


async def _nothing() -> None:
    """The half of the palette a store has not."""


async def _search(ctx: RequestContext, path: str, query: dict[str, Any], model: Any) -> Any:
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/search{path}",
        query=query,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, model)


@router.get("")
async def search(ctx: Ctx) -> dict[str, Any]:
    """Products and blog posts for the search palette, asked for at the same time."""
    query = await validated_query(ctx, ApiV1SearchProductRetrieveQuery)
    if not query["query"].strip():
        return {"products": None, "blogPosts": None}

    require_store_feature(ctx, "catalogue")
    # A store without a blog answers 404 to the blog search, and asking anyway failed the whole palette.
    posts: Awaitable[Any] = (
        _search(ctx, "/blog/post", query, BlogPostMeiliSearchResponse)
        if event_store_feature(ctx, "blog")
        else _nothing()
    )
    products, blog_posts = await asyncio.gather(_search(ctx, "/product", query, ProductMeiliSearchResponse), posts)
    return {"products": products or None, "blogPosts": blog_posts or None}


def _blog_posts_key(ctx: RequestContext) -> str:
    parts = ":".join(raw_param(ctx, name) for name in ("languageCode", "limit", "offset", "query"))
    return tenant_cache_key(ctx, f"search:blog-posts:{parts}")


@router.get("/blog-posts")
# As the product search: identical queries are cached briefly for load relief, never served stale.
@cached_route(name="SearchBlogPostViewSet", max_age=60, swr=False, key=_blog_posts_key)
async def search_blog_posts(ctx: Ctx) -> Any:
    """The search page's guides, paged apart from its products, which `/api/search` pages together."""
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, ApiV1SearchBlogPostRetrieveQuery)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/search/blog/post",
        query={
            "query": query["query"],
            "language_code": query.get("languageCode"),
            "limit": query.get("limit"),
            "offset": query.get("offset"),
        },
    )
    found = parse_data_as(response, BlogPostMeiliSearchResponse)
    ctx.log.set(search={"query": query["query"], "resultCount": len(found["results"])})
    return found


@router.get("/trending")
@cached_route(
    name="SearchTrending",
    # As long as Django keeps it. The answer is the store's and not a visitor's, and the palette asks on every open.
    max_age=60 * 5,
    stale_max_age=60 * 30,
    key=lambda ctx: tenant_cache_key(ctx, f"search-trending:{query_json(ctx)}"),
)
async def list_trending(ctx: Ctx) -> Any:
    """What the store's shoppers searched for in the last day."""
    query = await validated_query(ctx, ListTrendingSearchesQuery)
    # The queries are product searches unless the blog's are asked for (Django gates the same way).
    if query.get("contentType") != "blog":
        require_store_feature(ctx, "catalogue")
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/search/trending",
        query={
            "language_code": query.get("languageCode") or None,
            "content_type": query.get("contentType") or None,
            "limit": query.get("limit"),
        },
    )
    return parse_data_as(response, ListTrendingSearchesResponse)


@router.post("/click")
async def record_click(ctx: Ctx) -> None:
    """Tell Django which result was opened. Nobody waits for it."""
    body = await validated_body(ctx, ApiV1SearchClickCreateBody)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/search/click",
        method="POST",
        body=body,
        headers=create_headers(ctx),
        timeout=COUNT_LIMIT_MS,
    )
    ctx.status_code = 202
