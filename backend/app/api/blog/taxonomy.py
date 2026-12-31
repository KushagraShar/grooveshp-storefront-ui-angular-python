"""The blog's authors, categories and tags. They change seldom, so all of it is cached."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.parser import parse_data_as
from app.core.query_cache_key import query_cache_key
from app.core.raw_query import query_json
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_query
from app.schemas.django import (
    GetBlogAuthorPostsPath,
    GetBlogAuthorPostsQuery,
    GetBlogAuthorPostsResponse,
    ListBlogAuthorQuery,
    ListBlogAuthorResponse,
    ListBlogCategoryPostsPath,
    ListBlogCategoryPostsQuery,
    ListBlogCategoryPostsResponse,
    ListBlogCategoryQuery,
    ListBlogCategoryResponse,
    ListBlogTagQuery,
    ListBlogTagResponse,
    RetrieveBlogAuthorPath,
    RetrieveBlogAuthorResponse,
    RetrieveBlogCategoryPath,
    RetrieveBlogCategoryResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/blog")

_MINUTE = 60
_HOUR = 60 * _MINUTE
_DAY = 24 * _HOUR


async def _read(ctx: RequestContext, path: str, model: Any, query: dict[str, Any] | None = None) -> Any:
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/blog/{path}", query=query)
    return parse_data_as(response, model)


@router.get("/authors")
@cached_route(
    name="BlogAuthorViewSet",
    max_age=_HOUR,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-authors:{query_cache_key(ctx, ListBlogAuthorQuery)}"),
)
async def list_authors(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, ListBlogAuthorQuery)
    return await _read(ctx, "author", ListBlogAuthorResponse, query)


@router.get("/authors/{id}")
@cached_route(
    name="BlogAuthorDetail",
    max_age=_HOUR,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-author:{ctx.path_params['id']}"),
)
async def get_author(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    params = await router_params(ctx, RetrieveBlogAuthorPath)
    return await _read(ctx, f"author/{params['id']}", RetrieveBlogAuthorResponse)


@router.get("/authors/{id}/posts")
@cached_route(
    name="BlogAuthorPostsViewSet",
    # As a category's posts: a new one shows within ten minutes. An author's own page changes far less often.
    max_age=10 * _MINUTE,
    stale_max_age=_HOUR,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-author-posts:{ctx.path_params['id']}:{query_json(ctx)}"),
)
async def list_author_posts(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, GetBlogAuthorPostsQuery)
    params = await router_params(ctx, GetBlogAuthorPostsPath)
    return await _read(ctx, f"author/{params['id']}/posts", GetBlogAuthorPostsResponse, query)


@router.get("/categories")
@cached_route(
    name="BlogCategoryViewSet",
    max_age=30 * _MINUTE,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-categories:{query_cache_key(ctx, ListBlogCategoryQuery)}"),
)
async def list_categories(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, ListBlogCategoryQuery)
    return await _read(ctx, "category", ListBlogCategoryResponse, query)


@router.get("/categories/{id}")
@cached_route(
    name="BlogCategoryDetail",
    max_age=30 * _MINUTE,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-category:{ctx.path_params['id']}"),
)
async def get_category(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    params = await router_params(ctx, RetrieveBlogCategoryPath)
    return await _read(ctx, f"category/{params['id']}", RetrieveBlogCategoryResponse)


@router.get("/categories/{id}/posts")
@cached_route(
    name="BlogCategoryPostsViewSet",
    max_age=10 * _MINUTE,
    stale_max_age=_HOUR,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-category-posts:{ctx.path_params['id']}:{query_json(ctx)}"),
)
async def list_category_posts(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, ListBlogCategoryPostsQuery)
    params = await router_params(ctx, ListBlogCategoryPostsPath)
    return await _read(ctx, f"category/{params['id']}/posts", ListBlogCategoryPostsResponse, query)


@router.get("/tags")
@cached_route(
    name="BlogTagViewSet",
    max_age=30 * _MINUTE,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-tags:{query_cache_key(ctx, ListBlogTagQuery)}"),
)
async def list_tags(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, ListBlogTagQuery)
    return await _read(ctx, "tag", ListBlogTagResponse, query)
