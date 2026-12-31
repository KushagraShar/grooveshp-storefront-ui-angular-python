"""What a request is and what its answer will carry: the one object handlers, middleware and helpers share.

The gateway (`app/gateway/asgi.py`) creates it before anything else runs. A route takes it as `ctx: Ctx`.
"""

import asyncio
import hmac
import re
import time
import uuid
from collections.abc import Coroutine
from contextvars import ContextVar
from datetime import UTC, datetime
from email.utils import format_datetime
from types import SimpleNamespace
from typing import Annotated, Any, Final, Literal
from urllib.parse import quote, unquote, unquote_plus

from fastapi import Depends
from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import Request
from starlette.responses import RedirectResponse, Response
from starlette.types import Receive, Scope

from app.core.log import BoundLog
from app.core.tenant_host import tenant_host_of
from app.settings import get_settings
from app.shared.i18n.locales import DEFAULT_LOCALE

type QueryValue = str | list[str]

# `encodeURIComponent`'s unreserved characters beyond the ones `quote` always keeps.
_COOKIE_SAFE: Final = "!'()*"
_BROKEN_ESCAPE: Final = re.compile(r"%(?![0-9A-Fa-f]{2})")
_SCOPE_KEY: Final = "storefront.ctx"

_current: ContextVar["RequestContext | None"] = ContextVar("request_context", default=None)
# `asyncio` keeps only weak references to tasks: a job no one awaits must be held until it is done.
_background: set[asyncio.Task[Any]] = set()


def current_context() -> "RequestContext | None":
    """The request being answered, for code that has none in hand (the render budget, logging)."""
    return _current.get()


def bind_context(ctx: "RequestContext | None") -> Any:
    return _current.set(ctx)


def parse_query(raw: str) -> dict[str, QueryValue]:
    """A query string as h3's `getQuery` reads it: a repeated key is a list, a key without `=` the empty string."""
    query: dict[str, QueryValue] = {}
    for part in raw.split("&"):
        if not part:
            continue
        raw_key, _, raw_value = part.partition("=")
        key = unquote_plus(raw_key)
        if not key or key in ("__proto__", "constructor"):
            continue
        value = unquote_plus(raw_value)
        known = query.get(key)
        if known is None:
            query[key] = value
        elif isinstance(known, list):
            known.append(value)
        else:
            query[key] = [known, value]
    return query


def _decode_cookie(value: str) -> str:
    """A cookie's value, decoded; one that is not valid percent-encoding (another script's) as it was sent."""
    if _BROKEN_ESCAPE.search(value):
        return value
    try:
        return unquote(value, errors="strict")
    except UnicodeDecodeError:
        return value


def parse_cookies(header: str) -> dict[str, str]:
    """The request's cookies, decoded; of a name sent twice the first counts, as browsers order them."""
    cookies: dict[str, str] = {}
    for part in header.split(";"):
        name, separator, value = part.partition("=")
        name = name.strip()
        if separator and name and name not in cookies:
            cookies[name] = _decode_cookie(value.strip().strip('"'))
    return cookies


class RequestContext:
    """One request of a visitor (h3's event and its `context` in one)."""

    def __init__(self, scope: Scope, receive: Receive) -> None:
        self.request: Request = Request(scope, receive)
        self.headers: Headers = self.request.headers
        self.method: str = scope["method"]
        # The path as it was sent (percent-encoded), without the query.
        raw_path: bytes = scope.get("raw_path") or quote(scope["path"]).encode()
        self.path: str = raw_path.decode("latin-1").partition("?")[0]
        self.raw_query: str = scope.get("query_string", b"").decode("latin-1")
        self.query: dict[str, QueryValue] = parse_query(self.raw_query)
        self.path_params: dict[str, Any] = {}

        self.began_at: float = time.time() * 1000
        # Whether the call is the Angular SSR server's own (`x-ssr-secret`).
        secret = get_settings().ssr_secret
        sent = self.headers.get("x-ssr-secret", "")
        self.is_ssr: bool = bool(secret) and hmac.compare_digest(sent.encode(), secret.encode())
        forwarded_host = self.headers.get("x-forwarded-host") if self.is_ssr else None
        # Never `X-Forwarded-Host` of anyone else: the client controls it.
        self.host: str = forwarded_host or self.headers.get("host", "")
        self.tenant_host: str = tenant_host_of(self.host)
        self.tenant: dict[str, Any] | None = None
        self.locale: str = DEFAULT_LOCALE
        self.device_class: str = "desktop"
        # Cloudflare's id of the request where there is one, so a line here joins its logs.
        self.request_id: str = self.headers.get("cf-ray") or str(uuid.uuid4())
        self.log: BoundLog = BoundLog(self.request_id, self.method, self.path)
        self.state: SimpleNamespace = SimpleNamespace()

        # What the answer will carry, added to whichever response is sent.
        self.status_code: int = 200
        self.response_headers: MutableHeaders = MutableHeaders()
        self._cookies: dict[tuple[str, str], str] = {}
        self._request_cookies: dict[str, str] | None = None

    # --- the request ---

    def header(self, name: str) -> str | None:
        return self.headers.get(name)

    def cookie(self, name: str) -> str | None:
        if self._request_cookies is None:
            self._request_cookies = parse_cookies(self.headers.get("cookie", ""))
        return self._request_cookies.get(name)

    @property
    def url(self) -> str:
        """The path and query as they were sent."""
        return f"{self.path}?{self.raw_query}" if self.raw_query else self.path

    @property
    def protocol(self) -> Literal["http", "https"]:
        """The scheme the visitor used, by the proxy in front of us or the socket."""
        forwarded = self.headers.get("x-forwarded-proto", "").split(",")[0].strip()
        if forwarded:
            return "https" if forwarded == "https" else "http"
        return "https" if self.request.scope.get("scheme") == "https" else "http"

    @property
    def origin(self) -> str:
        return f"{self.protocol}://{self.host}"

    @property
    def client_ip(self) -> str | None:
        """The first address of `X-Forwarded-For`, else the socket's peer."""
        forwarded = self.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded
        client = self.request.client
        return client.host if client else None

    # --- the answer ---

    def set_cookie(
        self,
        name: str,
        value: str,
        *,
        max_age: int | None = None,
        expires: datetime | None = None,
        http_only: bool = False,
        secure: bool | None = None,
        same_site: Literal["lax", "strict", "none"] | None = "lax",
        path: str = "/",
        domain: str | None = None,
    ) -> None:
        """Set a cookie, replacing one this answer already sets. `secure=None` means: except on a dev server."""
        parts = [f"{name}={quote(value, safe=_COOKIE_SAFE)}"]
        if max_age is not None:
            parts.append(f"Max-Age={max_age}")
        if domain:
            parts.append(f"Domain={domain}")
        parts.append(f"Path={path}")
        if expires is not None:
            parts.append(f"Expires={format_datetime(expires.astimezone(UTC), usegmt=True)}")
        if http_only:
            parts.append("HttpOnly")
        if get_settings().is_production if secure is None else secure:
            parts.append("Secure")
        if same_site:
            parts.append(f"SameSite={same_site.capitalize()}")
        key = (name, path)
        self._cookies.pop(key, None)
        self._cookies[key] = "; ".join(parts)

    def pass_on_cookie(self, line: str) -> None:
        """Set a cookie as another answer to this visitor set it: `line` is its `Set-Cookie`."""
        cookie, *attributes = (part.strip() for part in line.split(";"))
        path = next(
            (value for name, _, value in (part.partition("=") for part in attributes) if name.lower() == "path"), "/"
        )
        key = (cookie.partition("=")[0], path)
        self._cookies.pop(key, None)
        self._cookies[key] = line

    def delete_cookie(
        self,
        name: str,
        *,
        path: str = "/",
        same_site: Literal["lax", "strict", "none"] | None = None,
        http_only: bool = False,
        secure: bool | None = False,
    ) -> None:
        self.set_cookie(name, "", max_age=0, path=path, same_site=same_site, http_only=http_only, secure=secure)

    def unset_response_cookie(self, name: str) -> None:
        """Take back a cookie this answer was going to set: the browser keeps what it has."""
        for key in [key for key in self._cookies if key[0] == name]:
            del self._cookies[key]

    def response_cookies(self) -> list[str]:
        """The `Set-Cookie` lines of the answer so far."""
        return list(self._cookies.values())

    def written_cookie(self, name: str) -> str | None:
        """The (decoded) value this answer sets for `name`; `None` when it sets none, `""` when it clears it."""
        for (cookie, _), line in reversed(self._cookies.items()):
            if cookie == name:
                return unquote(re.split(";", line, maxsplit=1)[0].partition("=")[2])
        return None

    def redirect(self, url: str, status: int = 302) -> Response:
        # The Location goes out as given: the caller built it from encoded parts.
        response = RedirectResponse(url="/", status_code=status)
        response.headers["location"] = url
        return response

    def run_later(self, job: Coroutine[Any, Any, Any]) -> None:
        """Run `job` after the answer, on nobody's time (h3's `waitUntil`)."""
        task = asyncio.create_task(job)
        _background.add(task)
        task.add_done_callback(_background.discard)

    def for_cached_route(self, vary_on: tuple[str, ...] = ()) -> "RequestContext":
        """The request as a cached route sees it: the store and the language, without the visitor.

        What a shared answer is made from must not depend on who asked first, so only the headers the cache is keyed
        on are left, and what the route says of its answer is collected apart from the visitor's own.
        """
        scope = dict(self.request.scope)
        scope["headers"] = [
            (name, value) for name, value in self.request.scope["headers"] if name.decode("latin-1").lower() in vary_on
        ]
        shared = RequestContext(scope, _no_body)
        for name in (
            "host",
            "tenant_host",
            "tenant",
            "locale",
            "device_class",
            "request_id",
            "log",
            "path_params",
            "began_at",
            "state",
            "is_ssr",
        ):
            setattr(shared, name, getattr(self, name))
        return shared


async def _no_body() -> Any:
    return {"type": "http.request", "body": b"", "more_body": False}


def attach_context(scope: Scope, ctx: RequestContext) -> None:
    scope[_SCOPE_KEY] = ctx


def context_of(scope: Scope) -> RequestContext:
    ctx = scope.get(_SCOPE_KEY)
    if not isinstance(ctx, RequestContext):
        raise RuntimeError("No request context: the storefront gateway creates it before any route runs")
    return ctx


async def get_context(request: Request) -> RequestContext:
    ctx = context_of(request.scope)
    ctx.path_params = request.path_params
    return ctx


Ctx = Annotated[RequestContext, Depends(get_context)]
