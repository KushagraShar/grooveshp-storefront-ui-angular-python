"""A small note in the shared cache storage, which no request waits long for."""

import asyncio
from collections.abc import Awaitable
from typing import Final

# Redis answers one in about a millisecond; one that hangs must not keep a sign-out waiting.
NOTE_LIMIT_MS: Final = 500


async def note_in_time[T](note: Awaitable[T]) -> T:
    """`note`, a read or a write of the storage, or a `TimeoutError`: the caller goes on without it."""
    return await asyncio.wait_for(note, NOTE_LIMIT_MS / 1000)
