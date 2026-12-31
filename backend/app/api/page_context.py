"""What the app starts from in a browser that was given no rendered page (`page_context`)."""

from typing import Any

from fastapi import APIRouter

from app.builder.theme_head import theme_head_html
from app.core.context import Ctx
from app.core.edge_cache import PRIVATE_CACHE_CONTROL
from app.gateway.page_context import page_context

router = APIRouter()


@router.get("/api/_context")
async def get_page_context(ctx: Ctx) -> Any:
    """`?path=` names the page the browser is on, `/` without one: what search engines may do with it goes by that."""
    ctx.response_headers["Cache-Control"] = PRIVATE_CACHE_CONTROL
    asked = ctx.query.get("path")
    path = asked if isinstance(asked, str) and asked.startswith("/") else "/"
    # The store's theme too: a page the server did not render has none in its head.
    return {**await page_context(ctx, path), "headHtml": await theme_head_html(ctx)}
