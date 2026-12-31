"""The cache under every cached route, function and page (Nitro's `defineCachedFunction`).

One entry per key: its value and when it was made. A fresh one is served as it is. An expired one is served once more
while it is made again in the background (`swr`), or made again first. Everyone who comes while an entry is being made
waits for that one, so a slow Django is asked once.
"""

import asyncio
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from app.core.log import log
from app.core.storage import cache_storage

# What is being made right now, by storage key.
_in_flight: dict[str, asyncio.Task[Any]] = {}


def _accept_all(_value: Any) -> bool:
    return True


@dataclass(frozen=True, slots=True)
class CachePolicy:
    """How long an entry is fresh, in seconds, and what becomes of one that is not."""

    max_age: float
    swr: bool = True
    # Whether a value may be stored: an error page is delivered to whoever waits, never kept.
    is_storable: Callable[[Any], bool] = _accept_all


async def _read(key: str) -> dict[str, Any] | None:
    try:
        entry = await cache_storage().get_item(key)
    except Exception as error:
        log.error("cache", "Cache read error", key=key, error=error)
        return None
    return entry if isinstance(entry, dict) and "value" in entry else None


async def _make(key: str, policy: CachePolicy, resolve: Callable[[], Awaitable[Any]]) -> Any:
    value = await resolve()
    if policy.is_storable(value):
        entry = {"value": value, "mtime": time.time() * 1000}
        try:
            # Served stale for as long as the storage keeps it, unless it is not to outlive its freshness.
            await cache_storage().set_item(key, entry, None if policy.swr else policy.max_age)
        except Exception as error:
            log.error("cache", "Cache write error", key=key, error=error)
    return value


def _start(key: str, policy: CachePolicy, resolve: Callable[[], Awaitable[Any]]) -> asyncio.Task[Any]:
    running = _in_flight.get(key)
    if running is not None:
        return running
    # A task of its own: the visitor who asked first may leave, the others still wait for it.
    task = asyncio.create_task(_make(key, policy, resolve))
    _in_flight[key] = task

    def done(finished: asyncio.Task[Any]) -> None:
        if _in_flight.get(key) is finished:
            del _in_flight[key]
        if not finished.cancelled():
            finished.exception()  # read here, so a failure nobody waits for is not reported as unretrieved

    task.add_done_callback(done)
    return task


def _log_failed_refresh(key: str) -> Callable[[asyncio.Task[Any]], None]:
    def report(task: asyncio.Task[Any]) -> None:
        if not task.cancelled() and (error := task.exception()) is not None:
            log.error("cache", "The refresh of a stale entry failed", key=key, error=error)

    return report


async def cached(
    key: str, policy: CachePolicy, resolve: Callable[[], Awaitable[Any]], *, invalidate: bool = False
) -> Any:
    """The entry at `key`, made by `resolve` when there is none to serve. `invalidate`: make it again regardless."""
    entry = await _read(key)
    is_fresh = entry is not None and time.time() * 1000 - entry.get("mtime", 0) <= policy.max_age * 1000
    if entry is not None and is_fresh and not invalidate:
        return entry["value"]
    is_first = key not in _in_flight
    task = _start(key, policy, resolve)
    if entry is not None and policy.swr:
        if is_first:
            task.add_done_callback(_log_failed_refresh(key))
        return entry["value"]
    return await asyncio.shield(task)
