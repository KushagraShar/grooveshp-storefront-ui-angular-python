"""The comments under the blog's posts."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.parser import parse_data_as
from app.core.query_cache_key import query_cache_key
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    CheckBlogCommentLikesBody,
    CheckBlogCommentLikesResponse,
    CreateBlogCommentBody,
    CreateBlogCommentQuery,
    CreateBlogCommentResponse,
    DestroyBlogCommentPath,
    LikeBlogCommentPath,
    LikeBlogCommentResponse,
    ListBlogCommentQuery,
    ListBlogCommentRepliesPath,
    ListBlogCommentRepliesQuery,
    ListBlogCommentRepliesResponse,
    ListBlogCommentResponse,
    UnlikeBlogCommentPath,
    UnlikeBlogCommentResponse,
    UpdateBlogCommentBody,
    UpdateBlogCommentPath,
    UpdateBlogCommentResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/blog/comments")


def _comment_url(path: str = "") -> str:
    return f"{get_settings().api_base_url}/blog/comment{path}"


@router.get("")
@cached_route(
    name="BlogCommentViewSet",
    max_age=60 * 5,
    stale_max_age=60 * 60,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-comments:{query_cache_key(ctx, ListBlogCommentQuery)}"),
)
async def list_comments(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blogComments")
    query = await validated_query(ctx, ListBlogCommentQuery)
    response = await backend_fetch(ctx)(_comment_url(), query=query)
    return parse_data_as(response, ListBlogCommentResponse)


@router.post("")
async def create_comment(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blogComments")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, CreateBlogCommentBody)
    query = await validated_query(ctx, CreateBlogCommentQuery)
    response = await backend_fetch(ctx)(
        _comment_url(), method="POST", body=body, query=query, headers=bearer(access_token)
    )
    return parse_data_as(response, CreateBlogCommentResponse)


@router.post("/liked-comments")
async def list_liked_comments(ctx: Ctx) -> Any:
    """Which of the comments named the reader likes."""
    require_store_feature(ctx, "blogComments")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, CheckBlogCommentLikesBody)
    response = await backend_fetch(ctx)(
        _comment_url("/liked_comments"), method="POST", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, CheckBlogCommentLikesResponse)


@router.put("/{id}")
async def update_comment(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blogComments")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, UpdateBlogCommentBody)
    params = await router_params(ctx, UpdateBlogCommentPath)
    response = await backend_fetch(ctx)(
        _comment_url(f"/{params['id']}"), method="PUT", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, UpdateBlogCommentResponse)


@router.delete("/{id}")
async def delete_comment(ctx: Ctx) -> dict[str, bool]:
    require_store_feature(ctx, "blogComments")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, DestroyBlogCommentPath)
    await backend_fetch(ctx)(_comment_url(f"/{params['id']}"), method="DELETE", headers=bearer(access_token))
    return {"success": True}


async def _set_like(ctx: RequestContext, method: str, path_model: Any, response_model: Any) -> Any:
    require_store_feature(ctx, "blogComments")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, path_model)
    response = await backend_fetch(ctx)(
        _comment_url(f"/{params['id']}/like"), method=method, headers=bearer(access_token)
    )
    return parse_data_as(response, response_model)


@router.put("/{id}/like")
async def like_comment(ctx: Ctx) -> Any:
    return await _set_like(ctx, "PUT", LikeBlogCommentPath, LikeBlogCommentResponse)


@router.delete("/{id}/like")
async def unlike_comment(ctx: Ctx) -> Any:
    return await _set_like(ctx, "DELETE", UnlikeBlogCommentPath, UnlikeBlogCommentResponse)


@router.get("/{id}/replies")
async def list_replies(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blogComments")
    params = await router_params(ctx, ListBlogCommentRepliesPath)
    query = await validated_query(ctx, ListBlogCommentRepliesQuery)
    response = await backend_fetch(ctx)(_comment_url(f"/{params['id']}/replies"), query=query)
    return parse_data_as(response, ListBlogCommentRepliesResponse)
