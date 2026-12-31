"""The probes: of the container, and of the process alone. And which build is served."""

from typing import Any

from fastapi import APIRouter

from app.core.build_id import build_id
from app.core.context import Ctx

router = APIRouter()


@router.get("/_health")
async def health(ctx: Ctx) -> Any:
    ctx.response_headers["Cache-Control"] = "no-store"
    return {"status": "ok"}


@router.get("/api/_alive")
async def alive() -> Any:
    return {"ok": True}


@router.get("/api/_build")
async def current_build(ctx: Ctx) -> Any:
    """An open page asks from time to time whether it is still the newest one."""
    ctx.response_headers["Cache-Control"] = "no-store"
    return {"id": build_id()}
