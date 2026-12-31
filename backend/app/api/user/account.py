"""The signed-in shopper's account: details, lists that hang off it, and the GDPR requests."""

import asyncio
from collections.abc import Awaitable
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.core.auth import get_all_auth_headers, require_all_auth_access_token, require_user_session
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx, RequestContext
from app.core.django_limits import FILE_READ_LIMIT_MS
from app.core.error import FetchError, HttpError
from app.core.parser import parse_data_as
from app.core.store_feature import event_store_feature, require_store_feature
from app.core.user_session import end_user_session, write_user_session
from app.core.validation import router_params, validated_body, validated_query
from app.schemas import django
from app.schemas.account_summary import AccountSummary
from app.settings import get_settings

router = APIRouter(prefix="/api/user/account", tags=["user"])

_FORM_TYPES = ("multipart/form-data", "application/x-www-form-urlencoded")


def _account_url(account_id: str | int, resource: str = "") -> str:
    return f"{get_settings().api_base_url}/user/account/{account_id}{resource}"


# --- the account band ---


async def _read_part(ctx: RequestContext, access_token: str, path: str, model: Any, **query: Any) -> Any:
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}{path}", query=query or None, headers=bearer(access_token)
    )
    return parse_data_as(response, model)


async def _absent_on_404(request: Awaitable[Any]) -> Any:
    try:
        return await request
    except FetchError as error:
        if error.status == 404:
            return None
        raise


async def _not_asked() -> None:
    """The part of a feature the store has switched off."""


def _is_usable(card: dict[str, Any], now: datetime) -> bool:
    expires_at = card["expiresAt"]
    return card["status"] == "ACTIVE" and (expires_at is None or datetime.fromisoformat(expires_at) > now)


@router.get("/summary")
async def get_account_summary(ctx: Ctx) -> AccountSummary:
    """Orders placed, points and tier, gift-card balance and business status, in one request from the browser.

    A feature the store has switched off is not asked for: Django would log `feature_gate:refused` on every account
    page, which pages the team. A 404 from one that is asked for also means "nothing to show": the B2B profile 404s
    for a shopper without one, as does a feature switched off within the tenant cache's lifetime. Any other failure
    fails the route. Never cached: per-user data.
    """
    token = await require_all_auth_access_token(ctx)
    has = {name: event_store_feature(ctx, name) for name in ("loyalty", "giftCards", "catalogue", "wholesale")}

    orders, loyalty, gift_cards, business = await asyncio.gather(
        _read_part(ctx, token, "/order/my_orders", django.ListMyOrdersResponse, pageSize=1),
        _absent_on_404(_read_part(ctx, token, "/loyalty/summary", django.GetLoyaltySummaryResponse))
        if has["loyalty"]
        else _not_asked(),
        # Every card, not the first page of them. They are bought from the catalogue: Django refuses them without one.
        _absent_on_404(_read_part(ctx, token, "/giftcard/mine", list[django.GiftCard], pagination="false"))
        if has["giftCards"] and has["catalogue"]
        else _not_asked(),
        _absent_on_404(_read_part(ctx, token, "/b2b/profile", django.GetB2bProfileResponse))
        if has["wholesale"]
        else _not_asked(),
    )

    now = datetime.now(UTC)
    return {
        "ordersCount": orders["count"],
        "loyalty": {"pointsBalance": loyalty["pointsBalance"], "tier": loyalty["tier"]} if loyalty else None,
        "giftCardBalance": None
        if gift_cards is None
        else sum(card["balance"] for card in gift_cards if _is_usable(card, now)),
        "businessStatus": business["status"] if business else None,
    }


# --- details ---


@router.get("/{id}")
async def get_account(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.RetrieveUserAccountPath)
    response = await backend_fetch(ctx)(_account_url(params["id"]), headers=bearer(access_token))
    return parse_data_as(response, django.RetrieveUserAccountResponse)


@router.put("/{id}")
async def update_account(ctx: Ctx) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.UpdateUserAccountBody)
    params = await router_params(ctx, django.UpdateUserAccountPath)
    response = await backend_fetch(ctx)(
        _account_url(params["id"]), method="PUT", body=body, headers=bearer(access_token)
    )
    account = parse_data_as(response, django.UpdateUserAccountResponse)
    await write_user_session(ctx, lambda session: {**session, "user": account})
    return account


@router.patch("/{id}")
async def partial_update_account(ctx: Ctx) -> Any:
    """Change some of the details. A form, not JSON: it may carry the profile picture, so its bytes go on as sent."""
    access_token = await require_all_auth_access_token(ctx)
    content_type = ctx.header("content-type") or ""
    if not content_type.lower().startswith(_FORM_TYPES):
        raise HttpError(400, "Expected a form")
    params = await router_params(ctx, django.PartialUpdateUserAccountPath)
    response = await backend_fetch(ctx)(
        _account_url(params["id"]),
        method="PATCH",
        body=await ctx.request.body(),
        headers={**bearer(access_token), "Content-Type": content_type},
    )
    account = parse_data_as(response, django.PartialUpdateUserAccountResponse)
    await write_user_session(ctx, lambda session: {**session, "user": account})
    return account


@router.post("/{id}/change-username")
async def change_username(ctx: Ctx) -> Any:
    await require_user_session(ctx)
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.ChangeUserAccountUsernameBody)
    params = await router_params(ctx, django.ChangeUserAccountUsernamePath)
    response = await backend_fetch(ctx)(
        _account_url(params["id"], "/change_username"), method="POST", body=body, headers=bearer(access_token)
    )
    data = parse_data_as(response, django.ChangeUserAccountUsernameResponse)

    def renamed(session: dict[str, Any]) -> dict[str, Any]:
        user = session.get("user")
        return {**session, "user": user and {**user, "username": body["username"]}}

    await write_user_session(ctx, renamed)
    return data


# --- lists of the account ---


async def _read_list(ctx: RequestContext, resource: str, path_model: Any, query_model: Any, model: Any) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, path_model)
    query = await validated_query(ctx, query_model)
    response = await backend_fetch(ctx)(_account_url(params["id"], resource), query=query, headers=bearer(access_token))
    return parse_data_as(response, model)


@router.get("/{id}/favourite-products")
async def list_favourite_products(ctx: Ctx) -> Any:
    require_store_feature(ctx, "favourites")
    return await _read_list(
        ctx,
        "/favourite_products",
        django.GetUserAccountFavouriteProductsPath,
        django.GetUserAccountFavouriteProductsQuery,
        django.GetUserAccountFavouriteProductsResponse,
    )


@router.get("/{id}/liked-blog-posts")
async def list_liked_blog_posts(ctx: Ctx) -> Any:
    require_store_feature(ctx, "blog")
    return await _read_list(
        ctx,
        "/liked_blog_posts",
        django.GetUserAccountLikedBlogPostsPath,
        django.GetUserAccountLikedBlogPostsQuery,
        django.GetUserAccountLikedBlogPostsResponse,
    )


@router.get("/{id}/notifications")
async def list_notifications(ctx: Ctx) -> Any:
    return await _read_list(
        ctx,
        "/notifications",
        django.GetUserAccountNotificationsPath,
        django.GetUserAccountNotificationsQuery,
        django.GetUserAccountNotificationsResponse,
    )


@router.get("/{id}/product-reviews")
async def list_product_reviews(ctx: Ctx) -> Any:
    require_store_feature(ctx, "accountReviews")
    return await _read_list(
        ctx,
        "/product_reviews",
        django.GetUserAccountProductReviewsPath,
        django.GetUserAccountProductReviewsQuery,
        django.GetUserAccountProductReviewsResponse,
    )


# --- GDPR ---


@router.post("/{id}/request-data-export")
async def request_data_export(ctx: Ctx) -> Any:
    await require_user_session(ctx)
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.RequestUserAccountDataExportPath)
    response = await backend_fetch(ctx)(
        _account_url(params["id"], "/request_data_export"), method="POST", headers=bearer(access_token)
    )
    return parse_data_as(response, django.RequestUserAccountDataExportResponse)


@router.get("/{id}/data-exports")
async def list_data_exports(ctx: Ctx) -> Any:
    await require_user_session(ctx)
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.ListUserAccountDataExportsPath)
    response = await backend_fetch(ctx)(_account_url(params["id"], "/data_exports"), headers=bearer(access_token))
    return parse_data_as(response, django.ListUserAccountDataExportsResponse)


@router.get("/{id}/data-exports/{export_id}/download")
async def download_data_export(ctx: Ctx) -> Response:
    """A shopper's data export, through their session.

    Django serves it to the account's owner alone and the browser holds no token to send, so the bytes pass through
    here. A 401, 404 or 410 reaches the page with Django's status.
    """
    await require_user_session(ctx)
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.DownloadUserAccountDataExportPath)
    export_id = params["export_id"]
    response = await backend_fetch(ctx).raw(
        _account_url(params["id"], f"/data_exports/{export_id}/download"),
        headers=bearer(access_token),
        timeout=FILE_READ_LIMIT_MS,
    )
    if not response.content:
        raise HttpError(502, status_text="Empty data export from upstream")
    return Response(
        response.content,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="data-export-{export_id}.json"'},
    )


@router.post("/{id}/delete-account")
async def delete_account(ctx: Ctx) -> Any:
    await require_user_session(ctx)
    await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.DeleteUserAccountGdprBody)
    params = await router_params(ctx, django.DeleteUserAccountGdprPath)
    response = await backend_fetch(ctx)(
        _account_url(params["id"], "/delete_account"),
        method="POST",
        body=body,
        # The allauth session token beside the Knox token: Django reads the shopper's recent reauthentication there.
        headers=await get_all_auth_headers(ctx),
    )
    data = parse_data_as(response, django.DeleteUserAccountGdprResponse)
    # Once Django has queued the deletion any further call would fail: the page goes home already signed out.
    await end_user_session(ctx, "moved")
    return data
