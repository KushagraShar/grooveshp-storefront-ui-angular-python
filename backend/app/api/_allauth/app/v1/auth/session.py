"""The visitor's own session: read it, end it."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth, ask_and_keep_session
from app.core.cart_session import clear_cart_session
from app.core.context import Ctx, RequestContext
from app.core.error import handle_all_auth_error
from app.core.user_session import end_user_session
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/session", tags=["allauth"])


async def _end_session_and_cart(ctx: RequestContext) -> None:
    """The cart goes with the session, unless a sign-in has taken its place meanwhile: it is then the next shopper's.

    Even when the session cannot be cleared, no cart of theirs stays behind.
    """
    try:
        ended = await end_user_session(ctx, "moved")
    except Exception as error:
        ctx.log.warn("auth", "Clearing the session on sign-out failed", error=error)
        ended = True
    if ended:
        await clear_cart_session(ctx)


async def _signed_out(ctx: RequestContext, error: Exception) -> Any:
    """Whatever allauth answered (a 401 once the session is gone), or none at all: the shopper is signed out here."""
    try:
        return await handle_all_auth_error(ctx, error)
    finally:
        await _end_session_and_cart(ctx)


@router.get("")
@all_auth_handler()
async def get_session(ctx: Ctx) -> Any:
    ctx.log.set(auth={"method": "session"})
    session = await ask_and_keep_session(ctx, "/auth/session", allauth.GetAllauthAppV1AuthSessionResponse, method="GET")
    if session["meta"].get("is_authenticated") is False:
        await end_user_session(ctx, "expired")
    return session


@router.delete("")
@all_auth_handler(_signed_out)
async def end_session(ctx: Ctx) -> Any:
    ctx.log.set(auth={"method": "logout"})
    answer = await ask_all_auth(ctx, "/auth/session", method="DELETE")
    await _end_session_and_cart(ctx)
    return answer
