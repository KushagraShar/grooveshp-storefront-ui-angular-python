"""The shared cache storage: cached pages, routes and functions, rate limits, tenant epochs, session notes.

`CACHE_BASE=redis` uses Redis, `memory` (the default) a bounded, expiring store of this process. A process that is to
use Redis serves from memory until a probe reaches it, and probes again, at most a minute apart, until one does: one
that booted during an outage must not keep a memory cache of its own for life, out of a purge's reach.
"""

import asyncio
import base64
import contextlib
import re
import time
from collections import OrderedDict
from collections.abc import Iterable
from typing import Any, Final, Protocol

import brotli
import orjson
from redis.asyncio import Redis
from redis.asyncio.retry import Retry
from redis.backoff import ExponentialBackoff
from redis.exceptions import RedisError

from app.core.build_id import build_id
from app.core.log import log
from app.settings import get_settings

# What one step of a Redis SCAN returns and how many keys a purge removes at a time (Redis's own default is 10).
CACHE_KEY_BATCH: Final = 500

_MOUNT: Final = "cache"
_BYTES_PER_MB: Final = 1024 * 1024
# Marks a compressed value. A plain one never starts with it: any value that does is compressed, however short.
_COMPRESSED_PREFIX: Final = b"br:"
# The rate-limit counters and epochs are a few bytes, which brotli would only grow.
_COMPRESS_MIN_BYTES: Final = 1024
# 5.5x smaller at about 1.6 ms for a page of 100 KB; higher stops paying for the CPU.
_BROTLI_QUALITY: Final = 5
_PROBE_STEP_S: Final = 5
_PROBE_MAX_DELAY_S: Final = 60
# The previous build's processes still read their own keys while a deploy rolls out.
_SWEEP_DELAY_S: Final = 60
_BUILD_ID_RE: Final = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.IGNORECASE)


class Driver(Protocol):
    async def get(self, key: str) -> bytes | None: ...
    async def set(self, key: str, value: bytes, ttl: float) -> None: ...
    async def remove(self, keys: Iterable[str]) -> int: ...
    async def keys(self, prefix: str) -> list[str]: ...
    async def close(self) -> None: ...


class MemoryDriver:
    """At most `max_bytes` of values, the least recently used dropped first, each gone after its own time to live."""

    def __init__(self, max_bytes: float) -> None:
        self._max_bytes = max_bytes
        self._size = 0
        self._entries: OrderedDict[str, tuple[bytes, float]] = OrderedDict()

    async def get(self, key: str) -> bytes | None:
        entry = self._entries.get(key)
        if entry is None:
            return None
        value, expires_at = entry
        if expires_at <= time.monotonic():
            self._drop(key)
            return None
        self._entries.move_to_end(key)
        return value

    async def set(self, key: str, value: bytes, ttl: float) -> None:
        self._drop(key)
        if len(value) > self._max_bytes:
            return
        self._entries[key] = (value, time.monotonic() + ttl)
        self._size += len(value)
        while self._size > self._max_bytes:
            self._drop(next(iter(self._entries)))

    async def remove(self, keys: Iterable[str]) -> int:
        return sum(self._drop(key) for key in keys)

    async def keys(self, prefix: str) -> list[str]:
        now = time.monotonic()
        return [key for key, (_, expires_at) in self._entries.items() if key.startswith(prefix) and expires_at > now]

    async def close(self) -> None:
        self._entries.clear()
        self._size = 0

    def _drop(self, key: str) -> bool:
        entry = self._entries.pop(key, None)
        if entry is None:
            return False
        self._size -= len(entry[0])
        return True


def compress_value(value: bytes) -> bytes:
    if len(value) < _COMPRESS_MIN_BYTES and not value.startswith(_COMPRESSED_PREFIX):
        return value
    return _COMPRESSED_PREFIX + base64.b64encode(brotli.compress(value, quality=_BROTLI_QUALITY))


def decompress_value(value: bytes) -> bytes:
    if not value.startswith(_COMPRESSED_PREFIX):
        return value
    return brotli.decompress(base64.b64decode(value.removeprefix(_COMPRESSED_PREFIX)))


class RedisDriver:
    """Redis under a prefix that carries the build id, so a deploy never serves the pages of the build before it."""

    def __init__(self, client: Redis, base: str) -> None:
        self._client = client
        self._base = base

    async def get(self, key: str) -> bytes | None:
        value = await self._client.get(f"{self._base}:{key}")
        return decompress_value(value) if isinstance(value, bytes) else None

    async def set(self, key: str, value: bytes, ttl: float) -> None:
        await self._client.set(f"{self._base}:{key}", compress_value(value), px=max(1, round(ttl * 1000)))

    async def remove(self, keys: Iterable[str]) -> int:
        names = [f"{self._base}:{key}" for key in keys]
        return int(await self._client.unlink(*names)) if names else 0

    async def keys(self, prefix: str) -> list[str]:
        start = len(self._base) + 1
        pattern = f"{_glob_escape(f'{self._base}:{prefix}')}*"
        return [key.decode()[start:] async for key in self._client.scan_iter(match=pattern, count=CACHE_KEY_BATCH)]

    async def close(self) -> None:
        with contextlib.suppress(RedisError):
            await self._client.aclose()


def _glob_escape(text: str) -> str:
    return re.sub(r"([*?\[\]\\])", r"\\\1", text)


def normalize_key(key: str) -> str:
    """A key as the storage keeps it: `/` is a segment's end like `:`, and no segment is empty."""
    return re.sub(r":+", ":", re.sub(r"[/\\]", ":", key)).strip(":")


class CacheStorage:
    """JSON values under `:`-delimited keys."""

    def __init__(self) -> None:
        settings = get_settings()
        self._default_ttl = settings.redis_ttl
        self._driver: Driver = MemoryDriver(settings.cache_memory_max_mb * _BYTES_PER_MB)
        self._jobs: list[asyncio.Task[None]] = []

    async def get_item(self, key: str) -> Any:
        value = await self._driver.get(normalize_key(key))
        return None if value is None else orjson.loads(value)

    async def set_item(self, key: str, value: Any, ttl: float | None = None) -> None:
        """Store `value` for `ttl` seconds (`REDIS_TTL` without one). One that lives no time is not stored at all."""
        seconds = self._default_ttl if ttl is None else ttl
        if seconds > 0:
            await self._driver.set(normalize_key(key), orjson.dumps(value), seconds)

    async def remove_item(self, key: str) -> None:
        await self._driver.remove([normalize_key(key)])

    async def remove_items(self, keys: Iterable[str]) -> int:
        """Remove many keys, `CACHE_KEY_BATCH` at a time; how many there were."""
        names = [normalize_key(key) for key in keys]
        return sum(
            [
                await self._driver.remove(names[at : at + CACHE_KEY_BATCH])
                for at in range(0, len(names), CACHE_KEY_BATCH)
            ]
        )

    async def get_keys(self, prefix: str = "") -> list[str]:
        """Every key under `prefix`. It walks every store's: only a purge may ask, never a visitor's request."""
        return await self._driver.keys(normalize_key(prefix))

    async def start(self) -> None:
        """Begin moving to Redis, in the background, where it is configured."""
        settings = get_settings()
        if settings.cache_base != "redis":
            log.info("cache", f"Using memory driver (CACHE_BASE={settings.cache_base})")
            return
        self._jobs.append(asyncio.create_task(self._move_to_redis()))

    async def close(self) -> None:
        for job in self._jobs:
            job.cancel()
        await asyncio.gather(*self._jobs, return_exceptions=True)
        self._jobs.clear()
        await self._driver.close()

    async def _move_to_redis(self) -> None:
        settings = get_settings()
        where = f"{settings.redis_host}:{settings.redis_port} (db: {settings.redis_db})"
        client = _redis_client()
        attempt = 1
        while not await _answers(client):
            delay = min(attempt * _PROBE_STEP_S, _PROBE_MAX_DELAY_S)
            log.warn("cache", f"Redis unavailable at {where}, keeping the memory driver, probing again in {delay}s")
            await asyncio.sleep(delay)
            attempt += 1
        base = f"{_MOUNT}:{build_id()}"
        self._driver = RedisDriver(client, base)
        log.info("cache", f"Redis driver mounted ({where}, TTL: {settings.redis_ttl}s, keyspace: {base})")
        await asyncio.sleep(_SWEEP_DELAY_S)
        await _sweep_superseded_builds(client, build_id())


def _redis_client() -> Redis:
    settings = get_settings()
    return Redis(
        host=settings.redis_host,
        port=settings.redis_port,
        db=settings.redis_db,
        password=settings.redis_password or None,
        socket_connect_timeout=5,
        # A request falls through to an uncached answer after three tries; the next one connects anew.
        retry=Retry(ExponentialBackoff(cap=2, base=0.2), 3),
        health_check_interval=30,
    )


async def _answers(client: Redis) -> bool:
    try:
        return bool(await client.ping())
    except (RedisError, OSError):
        return False


def is_superseded_build_key(key: str, current: str) -> bool:
    """Whether `key` belongs to another build's keyspace. A second segment that is no build id is never one."""
    mount, _, rest = key.partition(":")
    namespace = rest.partition(":")[0]
    return mount == _MOUNT and _BUILD_ID_RE.match(namespace) is not None and namespace != current


async def _sweep_superseded_builds(client: Redis, current: str) -> None:
    """Delete what earlier builds left: a build's pages are hundreds of megabytes that no process can read again.

    Once per deploy, by whichever process takes the lock. SCAN, never KEYS: the store is being served from here.
    """
    try:
        if not await client.set(f"{_MOUNT}:sweep:{current}", "1", nx=True, ex=900):
            return
        removed = 0
        doomed: list[bytes] = []
        async for key in client.scan_iter(match=f"{_MOUNT}:*", count=CACHE_KEY_BATCH):
            if is_superseded_build_key(key.decode(), current):
                doomed.append(key)
            if len(doomed) >= CACHE_KEY_BATCH:
                removed += await client.unlink(*doomed)
                doomed.clear()
        if doomed:
            removed += await client.unlink(*doomed)
        if removed:
            log.info("cache", f"Swept {removed} key(s) from superseded build namespaces")
    except RedisError as error:
        log.warn("cache", f"Build cache sweep skipped: {error}")


_storage: CacheStorage | None = None


def cache_storage() -> CacheStorage:
    global _storage
    if _storage is None:
        _storage = CacheStorage()
    return _storage


def reset_cache_storage() -> None:
    """Forget the process's cache: for tests, which each start with an empty one."""
    global _storage
    _storage = None
