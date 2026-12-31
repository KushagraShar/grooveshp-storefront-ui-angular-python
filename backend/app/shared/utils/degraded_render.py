"""Marks the render in progress as a fallback that must reach no cache (`DEGRADED_RENDER_HEADER` says why)."""

from app.core.context import RequestContext


def mark_degraded_render(ctx: RequestContext) -> None:
    """Record it alone: the gateway keeps the finished page out of every cache."""
    ctx.state.degraded_render = True


def is_degraded_render(ctx: RequestContext) -> bool:
    return getattr(ctx.state, "degraded_render", False)
