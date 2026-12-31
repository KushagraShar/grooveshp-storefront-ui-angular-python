"""The time a page being rendered has left for what it asks.

A page's reads arrive here as requests of the Angular server's own, which name when the visitor's request came
(`x-ssr-arrived-at`). From then on `RENDER_BUDGET_MS` holds for all of them together: afterwards a read is answered
with 504 and no new one is started. The page stops waiting, the read goes on: visitors share a cached function's call
in flight, so a page short of time must not fail the read of one that has all of its own. Only a render has a budget;
a write is never given up on.
"""

import asyncio
import time
from collections.abc import Awaitable, Coroutine, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any, Final

from app.core.django_limits import CACHED_ANSWER_MS, RENDER_BUDGET_MS
from app.core.exceptions import HttpError

# The reason of a 504 that is the page's own time, not one read's.
PAGE_OUT_OF_TIME: Final = "The page ran out of time"

# When the page being rendered has to be done, in epoch milliseconds; `None` outside a render.
_deadline: ContextVar[float | None] = ContextVar("render_deadline", default=None)


@contextmanager
def render_budget(arrived_at: float) -> Iterator[None]:
    """What runs in here reads for a page asked for at `arrived_at` (epoch milliseconds)."""
    before = _deadline.set(arrived_at + RENDER_BUDGET_MS)
    try:
        yield
    finally:
        _deadline.reset(before)


def _time_left() -> float | None:
    deadline = _deadline.get()
    return None if deadline is None else deadline - time.time() * 1000


def render_time_is_up() -> bool:
    """Whether the page being rendered has used its time up: it asks Django nothing more."""
    left = _time_left()
    return left is not None and left <= 0


async def outside_render_budget[T](job: Coroutine[Any, Any, T]) -> T:
    """Run `job` as no page's: what several visitors wait for must not stop because the first ran out of time."""

    async def unbounded() -> T:
        _deadline.set(None)
        return await job

    # A task has a copy of the context, so the deadline is lifted for `job` alone.
    return await asyncio.create_task(unbounded())


async def within_render_budget[T](answer: Awaitable[T]) -> T:
    """`answer`, or a 504 once the page being rendered has no time left for it. Outside a page, `answer`."""
    left = _time_left()
    if left is None:
        return await answer
    job = asyncio.ensure_future(answer)
    done, _ = await asyncio.wait({job}, timeout=max(left, CACHED_ANSWER_MS) / 1000)
    if job not in done:
        # Left running, for the cache and whoever else waits for it; its failure is then nobody's.
        job.add_done_callback(lambda late: late.cancelled() or late.exception())
        raise HttpError(504, status_text=PAGE_OUT_OF_TIME)
    return job.result()
