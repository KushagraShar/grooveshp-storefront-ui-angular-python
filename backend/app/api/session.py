"""The visitor's session, as the browser may know it."""

from typing import Any

from fastapi import APIRouter

from app.core.context import Ctx
from app.core.edge_cache import PRIVATE_CACHE_CONTROL
from app.core.user_session import end_user_session
from app.gateway.page_context import public_session

router = APIRouter()


@router.get("/api/_auth/session")
async def get_session(ctx: Ctx) -> Any:
    """Without the tokens; `{}` for a visitor without a session, who is handed no cookie for asking."""
    ctx.response_headers["Cache-Control"] = PRIVATE_CACHE_CONTROL
    return await public_session(ctx)


@router.delete("/api/_auth/session")
async def end_session(ctx: Ctx) -> Any:
    return {"loggedOut": await end_user_session(ctx, "moved", at_once=True)}
