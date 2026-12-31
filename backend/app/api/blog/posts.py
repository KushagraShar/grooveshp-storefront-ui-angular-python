"""The blog's posts: read by everyone, liked by the signed-in, counted once a day."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import read_user_session, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.cart_session import get_cart_session
from app.core.context import Ctx, RequestContext
from app.core.django_limits import COUNT_LIMIT_MS
from app.core.note_in_time import note_in_time
from app.core.parser import parse_data_as
from app.core.query_cache_key import query_cache_key
from app.core.storage import cache_storage
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    CheckBlogPostLikesBody,
    CheckBlogPostLikesResponse,
    CompleteBlogPostQuizPath,
    CompleteBlogPostQuizResponse,
    IncrementBlogPostViewsPath,
    LikeBlogPostPath,
    LikeBlogPostResponse,
    ListBlogPostCommentsPath,
    ListBlogPostCommentsQuery,
    ListBlogPostCommentsResponse,
    ListBlogPostQuery,
    ListBlogPostRelatedPath,
    ListBlogPostRelatedResponse,
    ListBlogPostResponse,
    RetrieveBlogPostPath,
    RetrieveBlogPostResponse,
    UnlikeBlogPostPath,
    UnlikeBlogPostResponse,
)
from app.settings import get_settings

router = APIRouter(prefix="/api/blog/posts")

_MINUTE = 60
_HOUR = 60 * _MINUTE
_DAY = 24 * _HOUR


def _post_url(path: str = "") -> str:
    return f"{get_settings().api_base_url}/blog/post{path}"


# --- reading ---


@router.get("")
@cached_route(
    name="BlogPostViewSet",
    max_age=10 * _MINUTE,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-posts:{query_cache_key(ctx, ListBlogPostQuery)}"),
)
async def list_posts(ctx: Ctx) -> Any:
    """Cards: the schema of a list's post has no body, so parsing drops it and the answer stays small."""
    require_store_feature(ctx, "blog")
    query = await validated_query(ctx, ListBlogPostQuery)
    response = await backend_fetch(ctx)(_post_url(), query=query)
    return parse_data_as(response, ListBlogPostResponse)


@router.get("/{id}")
@cached_route(
    name="BlogPostDetailViewSet",
    max_age=10 * _MINUTE,
    stale_max_age=2 * _HOUR,
    key=lambda ctx: tenant_cache_key(ctx, f"blog-post:{ctx.path_params['id']}"),
)
async def get_post(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    params = await router_params(ctx, RetrieveBlogPostPath)
    response = await backend_fetch(ctx)(_post_url(f"/{params['id']}"))
    return parse_data_as(response, RetrieveBlogPostResponse)


@router.get("/{id}/comments")
@cached_route(
    name="BlogPostComments",
    max_age=5 * _MINUTE,
    stale_max_age=_HOUR,
    key=lambda ctx: tenant_cache_key(
        ctx, f"post-comments:{ctx.path_params['id']}:{query_cache_key(ctx, ListBlogPostCommentsQuery)}"
    ),
)
async def list_post_comments(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blogComments")
    params = await router_params(ctx, ListBlogPostCommentsPath)
    query = await validated_query(ctx, ListBlogPostCommentsQuery)
    response = await backend_fetch(ctx)(_post_url(f"/{params['id']}/comments"), query=query)
    return parse_data_as(response, ListBlogPostCommentsResponse)


@router.get("/{id}/related-posts")
@cached_route(
    name="BlogPostRelatedPosts",
    # Django purges it on a write of a post, a category, an author or a tag, so the time only bounds a missed purge.
    max_age=6 * _HOUR,
    stale_max_age=_DAY,
    key=lambda ctx: tenant_cache_key(ctx, f"related-posts:{ctx.path_params['id']}"),
)
async def list_related_posts(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    params = await router_params(ctx, ListBlogPostRelatedPath)
    response = await backend_fetch(ctx)(_post_url(f"/{params['id']}/related_posts"))
    return parse_data_as(response, ListBlogPostRelatedResponse)


# --- the signed-in reader ---


@router.post("/liked-posts")
async def list_liked_posts(ctx: Ctx) -> Any:
    """Which of the posts named the reader likes."""
    require_store_feature(ctx, "blog")
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, CheckBlogPostLikesBody)
    response = await backend_fetch(ctx)(
        _post_url("/liked_posts"), method="POST", body=body, headers=bearer(access_token)
    )
    return parse_data_as(response, CheckBlogPostLikesResponse)


async def _set_like(ctx: RequestContext, method: str, path_model: Any, response_model: Any) -> Any:
    require_store_feature(ctx, "blog")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, path_model)
    response = await backend_fetch(ctx)(_post_url(f"/{params['id']}/like"), method=method, headers=bearer(access_token))
    return parse_data_as(response, response_model)


@router.put("/{id}/like")
async def like_post(ctx: Ctx) -> Any:
    return await _set_like(ctx, "PUT", LikeBlogPostPath, LikeBlogPostResponse)


@router.delete("/{id}/like")
async def unlike_post(ctx: Ctx) -> Any:
    return await _set_like(ctx, "DELETE", UnlikeBlogPostPath, UnlikeBlogPostResponse)


@router.post("/{id}/quiz/complete")
async def complete_quiz(ctx: Ctx) -> Any:
    """Tell Django that the signed-in customer finished a post's quiz.

    It pays the store's points once per account and post, or says why not. No body is taken and none is read: the
    answers are not sent to the store, and the privacy policy says so.
    """
    require_store_feature(ctx, "blog", "loyalty")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, CompleteBlogPostQuizPath)
    response = await backend_fetch(ctx)(
        _post_url(f"/{params['id']}/quiz/complete"), method="POST", headers=bearer(access_token)
    )
    return parse_data_as(response, CompleteBlogPostQuizResponse)


# --- views ---


async def _is_noted(key: str) -> bool:
    try:
        return await note_in_time(cache_storage().get_item(key)) is not None
    except Exception:
        return False


async def _note(ctx: RequestContext, key: str) -> None:
    try:
        await note_in_time(cache_storage().set_item(key, True, _DAY))
    except Exception as error:
        ctx.log.debug("blog", "The view could not be noted", error=str(error))


@router.post("/{id}/update-view-count")
async def update_view_count(ctx: Ctx) -> None:
    """Count a view, once a day for a reader who is known.

    The caller fires and forgets, so a counted view answers 204 whatever Django's success carries; a refusal (the
    throttle's 429) passes through. A reader is known by their session or their cart. The note is kept here and not in
    the session, whose every write sends the whole of it back, and nobody gets an identifier only to be counted by.
    Django throttles the rest per visitor.
    """
    require_store_feature(ctx, "blog")
    params = await router_params(ctx, IncrementBlogPostViewsPath)
    reader = (await read_user_session(ctx)).get("id") or (await get_cart_session(ctx)).get("cartId")
    seen_key = f"viewed-post:{reader}:{params['id']}" if reader else None
    if seen_key and await _is_noted(seen_key):
        return
    await backend_fetch(ctx)(_post_url(f"/{params['id']}/update_view_count"), method="POST", timeout=COUNT_LIMIT_MS)
    # Only a view Django counted: one it refused may be tried again.
    if seen_key:
        await _note(ctx, seen_key)
