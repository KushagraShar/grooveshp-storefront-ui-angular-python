"""Cached routes and cached functions.

A cached route answers every visitor alike, so it sees the store and the language and nothing of the visitor. Django's
cache management purges the entries by their names, `nitro:handlers:<name>` and `nitro:functions:<name>`, which are
therefore a contract with it.
"""

import base64
import hashlib
import re
import time
from collections.abc import Awaitable, Callable, Iterable, Mapping
from datetime import UTC, datetime
from email.utils import format_datetime, parsedate_to_datetime
from functools import wraps
from typing import Any, Final

import orjson
from starlette.responses import Response

from app.core.cache_key import escape_key
from app.core.cached import CachePolicy, cached
from app.core.context import RequestContext

type CachedResponse = dict[str, Any]  # {code, headers, body}
type Moments = Iterable[str | None]

_NOT_CACHEABLE: Final = re.compile(r"(?:^|[\s,])(?:private|no-store|no-cache)(?:$|[\s,=])", re.IGNORECASE)


def _is_iso_moment_before(moment: str | None, limit: float) -> bool:
    if not moment:
        return False
    try:
        when = datetime.fromisoformat(moment)
    except ValueError:
        return False
    return (when if when.tzinfo else when.replace(tzinfo=UTC)).timestamp() < limit


def is_cacheable(headers: dict[str, str]) -> bool:
    """Whether an answer may be given to anyone else: it sets no cookie and does not say that it must not."""
    return "set-cookie" not in headers and _NOT_CACHEABLE.search(headers.get("cache-control", "")) is None


def is_storable_response(response: CachedResponse) -> bool:
    return response["code"] < 400 and response["body"] is not None and is_cacheable(response["headers"])


def freeze_response(
    status: int, headers: dict[str, str], body: str, *, max_age: float, swr: bool, stale_max_age: float | None = None
) -> CachedResponse:
    """An answer as the cache keeps it, with the validators and the `Cache-Control` it is replayed with."""
    headers = {name.lower(): value for name, value in headers.items()}
    digest = base64.urlsafe_b64encode(hashlib.sha256(body.encode()).digest()).decode().rstrip("=")
    headers.setdefault("etag", f'W/"{digest}"')
    headers.setdefault("last-modified", format_datetime(datetime.now(UTC), usegmt=True))
    if is_cacheable(headers):
        if swr:
            stale = f"stale-while-revalidate={stale_max_age:g}" if stale_max_age else "stale-while-revalidate"
            headers["cache-control"] = f"s-maxage={max_age:g}, {stale}" if max_age else stale
        elif max_age:
            headers["cache-control"] = f"max-age={max_age:g}"
    return {"code": status, "headers": headers, "body": body}


def is_not_modified(ctx: RequestContext, headers: Mapping[str, str]) -> bool:
    """Whether the visitor has the answer already, by the validators they sent."""
    if ctx.header("if-none-match") == headers["etag"]:
        return True
    since = ctx.header("if-modified-since")
    if not since:
        return False
    try:
        return parsedate_to_datetime(since) >= parsedate_to_datetime(headers["last-modified"])
    except ValueError:
        return False


def replay_response(ctx: RequestContext, response: CachedResponse, max_age: float) -> Response:
    """A kept answer for this visitor: a 304 when they have it already."""
    headers = response["headers"]
    if is_cacheable(headers) and is_not_modified(ctx, headers):
        return Response(
            status_code=304,
            headers={
                "etag": headers["etag"],
                "last-modified": headers["last-modified"],
                "cache-control": f"public, max-age={max_age:g}, s-maxage={max_age:g}",
            },
        )
    return Response(response["body"], status_code=response["code"], headers=headers)


async def _answer_of(
    route: Callable[[], Awaitable[Any]], shared: RequestContext
) -> tuple[int, dict[str, str], str, Any]:
    """What a route answered: its status, headers and body as text, and the answer itself."""
    answer = await route()
    headers = dict(shared.response_headers.items())
    if isinstance(answer, Response):
        return answer.status_code, {**dict(answer.headers), **headers}, bytes(answer.body).decode(), None
    if isinstance(answer, str):
        return shared.status_code, {"content-type": "text/html; charset=utf-8", **headers}, answer, answer
    body = orjson.dumps(answer).decode()
    return shared.status_code, {"content-type": "application/json", **headers}, body, answer


def _context_in(args: tuple[Any, ...], kwargs: dict[str, Any]) -> RequestContext:
    for value in (*args, *kwargs.values()):
        if isinstance(value, RequestContext):
            return value
    raise TypeError("A cached route takes the request context: `async def route(ctx: Ctx)`")


def cached_route(
    name: str,
    max_age: float,
    key: Callable[[RequestContext], str],
    *,
    swr: bool = True,
    stale_max_age: float | None = None,
    varies: tuple[str, ...] = (),
    should_bypass_cache: Callable[[RequestContext], Awaitable[bool] | bool] | None = None,
    should_invalidate_cache: Callable[[RequestContext], bool] | None = None,
    valid_until: Callable[[Any], Moments] | None = None,
) -> Callable[[Callable[..., Awaitable[Any]]], Callable[..., Awaitable[Response]]]:
    """Cache what a route answers, under the router's decorator: `@cached_route("ProductList", 60, key=...)`.

    `key` names the entry, by `tenant_cache_key` for anything that differs between stores. `varies` are the request
    headers the route may read (it sees no others). A bypassed request neither reads nor writes the cache, and an
    invalidating one fills it anew. `valid_until` names the moments the answer stops holding at: its entry is then
    never served stale and never outlives one.
    """
    if valid_until is not None:
        swr = False
    policy = CachePolicy(max_age, swr, is_storable_response)
    headers_seen = tuple(header.lower() for header in varies)

    def decorate(route: Callable[..., Awaitable[Any]]) -> Callable[..., Awaitable[Response]]:
        @wraps(route)
        async def answer(*args: Any, **kwargs: Any) -> Response:
            ctx = _context_in(args, kwargs)
            shared = ctx.for_cached_route(headers_seen)

            async def resolve() -> CachedResponse:
                def run() -> Awaitable[Any]:
                    return route(
                        *(shared if value is ctx else value for value in args),
                        **{name: shared if value is ctx else value for name, value in kwargs.items()},
                    )

                status, headers, body, said = await _answer_of(run, shared)
                if valid_until is not None and status < 400:
                    kept_until = time.time() + max_age
                    if any(_is_iso_moment_before(moment, kept_until) for moment in valid_until(said)):
                        headers["cache-control"] = "no-store"
                return freeze_response(status, headers, body, max_age=max_age, swr=swr, stale_max_age=stale_max_age)

            if should_bypass_cache is not None:
                bypass = should_bypass_cache(ctx)
                if bypass if isinstance(bypass, bool) else await bypass:
                    return replay_response(ctx, await resolve(), max_age)
            suffix = ":HEAD" if ctx.method == "HEAD" else ""
            stored_at = f"nitro:handlers:{name}:{escape_key(key(ctx))}{suffix}.json"
            invalidate = should_invalidate_cache is not None and should_invalidate_cache(ctx)
            return replay_response(ctx, await cached(stored_at, policy, resolve, invalidate=invalidate), max_age)

        return answer

    return decorate


def cached_function[**P, T](
    name: str, max_age: float, key: Callable[..., str], *, swr: bool = True
) -> Callable[[Callable[P, Awaitable[T]]], Callable[P, Awaitable[T]]]:
    """Cache what a function returns (JSON). `key` gets the same arguments: the store, the language and what is asked.

    It has no request, so the store and the language are arguments: they key the entry and go to Django
    (`backend_fetch_for`). Wrap the key in `hashed_cache_key`.
    """
    policy = CachePolicy(max_age, swr)

    def decorate(function: Callable[P, Awaitable[T]]) -> Callable[P, Awaitable[T]]:
        @wraps(function)
        async def answer(*args: P.args, **kwargs: P.kwargs) -> T:
            stored_at = f"nitro:functions:{name}:{key(*args, **kwargs)}.json"
            return await cached(stored_at, policy, lambda: function(*args, **kwargs))

        return answer

    return decorate
