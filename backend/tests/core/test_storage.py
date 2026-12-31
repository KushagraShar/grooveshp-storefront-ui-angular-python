"""The shared cache storage: in memory with a bound, in Redis under the build's own keys."""

import asyncio
import time
from collections.abc import AsyncIterator, Callable, Iterable
from fnmatch import fnmatchcase
from typing import Any

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core import storage as storage_module
from app.core.build_id import build_id
from app.core.storage import (
    CacheStorage,
    MemoryDriver,
    compress_value,
    decompress_value,
    is_superseded_build_key,
)
from app.settings import get_settings
from tests.commerce.samples import Json

CURRENT = "11111111-1111-4111-8111-111111111111"
EARLIER = "22222222-2222-4222-8222-222222222222"


@pytest.fixture
def advance(monkeypatch: pytest.MonkeyPatch) -> Callable[[float], None]:
    passed = 0.0
    now = time.monotonic

    def move(seconds: float) -> None:
        nonlocal passed
        passed += seconds

    monkeypatch.setattr(storage_module.time, "monotonic", lambda: now() + passed)
    return move


# --- in memory ---


async def test_a_value_is_gone_after_its_time(advance: Callable[[float], None]) -> None:
    storage = CacheStorage()
    await storage.set_item("a", {"n": 1}, ttl=60)
    await storage.set_item("b", {"n": 2})
    assert await storage.get_item("a") == {"n": 1}
    advance(61)
    assert await storage.get_item("a") is None
    assert await storage.get_keys() == ["b"]
    # Without a time of its own a value lives as long as `REDIS_TTL` says.
    advance(get_settings().redis_ttl)
    assert await storage.get_item("b") is None


@pytest.mark.parametrize("ttl", [0, -1])
async def test_a_value_that_lives_no_time_is_not_stored(ttl: float) -> None:
    storage = CacheStorage()
    await storage.set_item("a", 1, ttl=ttl)
    assert await storage.get_item("a") is None


async def test_the_value_nobody_read_longest_makes_room() -> None:
    driver = MemoryDriver(max_bytes=10)
    for key in ("a", "b"):
        await driver.set(key, b"12345", 60)
    await driver.get("a")
    await driver.set("c", b"12345", 60)
    assert await driver.keys("") == ["a", "c"]
    # One that is larger than all of it is not kept, and drives nothing out.
    await driver.set("d", b"12345678901", 60)
    assert await driver.keys("") == ["a", "c"]


async def test_a_slash_ends_a_segment_as_a_colon_does() -> None:
    storage = CacheStorage()
    await storage.set_item("nitro:handlers/a:/b", 1)
    assert await storage.get_keys("nitro/handlers") == ["nitro:handlers:a:b"]
    assert await storage.remove_items(["nitro/handlers/a/b", "gone"]) == 1


# --- compression ---


def test_a_large_value_is_kept_compressed_and_read_back() -> None:
    page = ("<p>Καλημέρα</p>" * 200).encode()
    kept = compress_value(page)
    assert len(kept) < len(page) / 5
    assert decompress_value(kept) == page


@pytest.mark.parametrize("value", [b"1", b"x" * 1023, b""])
def test_a_short_value_stays_readable(value: bytes) -> None:
    assert compress_value(value) == decompress_value(value) == value


def test_a_value_that_looks_compressed_is_told_apart() -> None:
    assert decompress_value(compress_value(b"br:plain")) == b"br:plain"


# --- builds ---


@pytest.mark.parametrize(
    ("key", "superseded"),
    [
        (f"cache:{EARLIER}:nitro:routes:a", True),
        (f"cache:{CURRENT}:nitro:routes:a", False),
        (f"cache:sweep:{EARLIER}", False),
        ("cache:nitro:handlers:a", False),
        (f"other:{EARLIER}:a", False),
    ],
)
def test_knows_the_keys_of_earlier_builds(key: str, superseded: bool) -> None:
    assert is_superseded_build_key(key, CURRENT) is superseded


# --- in Redis ---


class FakeRedis:
    """As much of the client as the storage uses."""

    def __init__(self) -> None:
        self.answers = True
        self.pings = 0
        self.values: dict[str, bytes] = {}
        self.ttls: dict[str, int] = {}
        self.unlinked: list[int] = []
        self.closed = False

    async def ping(self) -> bool:
        self.pings += 1
        if not self.answers:
            raise RedisConnectionError("refused")
        return True

    async def get(self, key: str) -> bytes | None:
        return self.values.get(key)

    async def set(self, key: str, value: Any, *, px: int = 0, nx: bool = False, ex: int = 0) -> bool:
        if nx and key in self.values:
            return False
        self.values[key] = value if isinstance(value, bytes) else str(value).encode()
        self.ttls[key] = px or ex * 1000
        return True

    async def unlink(self, *keys: str | bytes) -> int:
        self.unlinked.append(len(keys))
        names = [key.decode() if isinstance(key, bytes) else key for key in keys]
        return sum(self.values.pop(name, None) is not None for name in names)

    async def scan_iter(self, *, match: str, count: int) -> AsyncIterator[bytes]:
        for key in [key for key in self.values if fnmatchcase(key, match)]:
            yield key.encode()

    async def aclose(self) -> None:
        self.closed = True


@pytest.fixture
async def redis(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[FakeRedis]:
    """The storage of a server that is to use Redis; a wait of its takes no time."""
    client = FakeRedis()
    sleep = asyncio.sleep
    monkeypatch.setenv("CACHE_BASE", "redis")
    monkeypatch.setenv("BUILD_ID", CURRENT)
    get_settings.cache_clear()
    build_id.cache_clear()
    monkeypatch.setattr(storage_module, "_redis_client", lambda: client)
    monkeypatch.setattr(storage_module.asyncio, "sleep", lambda _seconds: sleep(0))
    yield client
    build_id.cache_clear()


async def _until(done: Callable[[], bool]) -> None:
    for _ in range(1000):
        if done():
            return
        await asyncio.wait({asyncio.ensure_future(_nothing())})
    raise AssertionError("It never came")


async def _nothing() -> None:
    return None


def _in_redis(lines: Iterable[Json]) -> bool:
    return any("Redis driver mounted" in str(line.get("message")) for line in lines)


async def test_keeps_values_under_the_builds_name_compressed_and_for_their_time(
    redis: FakeRedis, lines: list[Json]
) -> None:
    storage = CacheStorage()
    await storage.start()
    await _until(lambda: _in_redis(lines))
    await storage.set_item("nitro:routes:_:a", "x" * 5000, ttl=1.5)
    await storage.set_item("rate:a", 1)
    page, counter = f"cache:{CURRENT}:nitro:routes:_:a", f"cache:{CURRENT}:rate:a"
    assert redis.values[page].startswith(b"br:")
    assert redis.values[counter] == b"1"
    assert (redis.ttls[page], redis.ttls[counter]) == (1500, get_settings().redis_ttl * 1000)
    assert await storage.get_item("nitro:routes:_:a") == "x" * 5000
    assert await storage.get_keys("nitro:routes") == ["nitro:routes:_:a"]
    await storage.close()
    assert redis.closed


async def test_serves_from_memory_until_redis_answers(redis: FakeRedis, lines: list[Json]) -> None:
    redis.answers = False
    storage = CacheStorage()
    await storage.start()
    await storage.set_item("a", 1)
    assert await storage.get_item("a") == 1
    await _until(lambda: redis.pings > 20)
    assert not _in_redis(lines)
    # Probed again at most a minute apart, for as long as it takes.
    waits = [int(str(line["message"]).rpartition(" ")[2][:-1]) for line in lines if line["level"] == "warn"]
    assert (waits[:3], max(waits)) == ([5, 10, 15], 60)
    redis.answers = True
    await _until(lambda: _in_redis(lines))
    await storage.close()


async def test_a_server_that_closes_probes_no_more(redis: FakeRedis) -> None:
    redis.answers = False
    storage = CacheStorage()
    await storage.start()
    await _until(lambda: redis.pings > 1)
    await storage.close()
    pings = redis.pings
    await _nothing()
    assert redis.pings == pings


async def test_the_pages_of_earlier_builds_are_swept_once(redis: FakeRedis, lines: list[Json]) -> None:
    doomed = {f"cache:{EARLIER}:nitro:routes:{at}": b"1" for at in range(1200)}
    kept = {f"cache:{CURRENT}:a": b"1", "cache:nitro:handlers:a": b"1", "bull:a": b"1"}
    redis.values = {**doomed, **kept}
    storage = CacheStorage()
    await storage.start()
    await _until(lambda: any("Swept 1200" in str(line.get("message")) for line in lines))
    assert set(redis.values) == {*kept, f"cache:sweep:{CURRENT}"}
    assert redis.unlinked == [500, 500, 200]
    await storage.close()


async def test_one_process_sweeps_for_all(redis: FakeRedis, lines: list[Json]) -> None:
    redis.values = {f"cache:sweep:{CURRENT}": b"1", f"cache:{EARLIER}:a": b"1"}
    storage = CacheStorage()
    await storage.start()
    await _until(lambda: storage._jobs[0].done())
    assert f"cache:{EARLIER}:a" in redis.values
    await storage.close()


async def test_nobody_asks_for_redis_where_it_is_not_configured(
    redis: FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("CACHE_BASE", "memory")
    get_settings.cache_clear()
    storage = CacheStorage()
    await storage.start()
    assert (redis.pings, storage._jobs) == (0, [])
