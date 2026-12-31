"""The fetcher for every call to Django.

It adds what Django needs to answer as the right store, without redirecting inside the cluster:

- `X-Forwarded-Proto: https`, or `SECURE_SSL_REDIRECT` answers with a redirect out of the cluster;
- `X-Forwarded-Host`, the store the call is for, and `X-Language`, the language Django renders in;
- the visitor's identity and the request's `X-Correlation-ID`, so throttles and logs see the caller.

A header the call sets itself wins over these. Beside them every call proves it is this server's
(`storefront_proof_headers`) and follows no redirect. All of it goes to Django only: `is_internal_backend_url` keeps
the secrets off any other host.

Every call has a time limit by what it is (`django_limits.py`): a read a short one its single retry counts against, a
write a long one and no retry. A call whose time is up fails with 504, which nobody asks again for.
"""

import asyncio
import time
from collections.abc import Mapping
from typing import Any, Final
from urllib.parse import quote, urlsplit

import httpx
import orjson

from app.core.client_identity import client_identity_headers
from app.core.context import RequestContext
from app.core.django_limits import READ_LIMIT_MS, WRITE_LIMIT_MS, is_read
from app.core.exceptions import FetchError
from app.core.http_clients import http_clients
from app.core.locale import request_locale
from app.core.log import log
from app.core.render_budget import PAGE_OUT_OF_TIME, render_time_is_up
from app.core.tenant_host import request_tenant_host
from app.settings import get_settings

_GATEWAY_TIMEOUT: Final = 504
_PAYLOAD_METHODS: Final = frozenset({"POST", "PUT", "PATCH", "DELETE"})
# Worth asking once more after: a dropped connection or a quick failure. Not a 504, which let the time run out.
_RETRIED_STATUSES: Final = frozenset({408, 409, 425, 429, 500, 502, 503})
_QUERY_SAFE: Final = "-_.!~*'()"

type Query = Mapping[str, Any]


def _origin_of(url: str) -> str | None:
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        return None
    if parts.scheme not in ("http", "https") or not parts.hostname:
        return None
    default = 443 if parts.scheme == "https" else 80
    return f"{parts.scheme}://{parts.hostname}:{port or default}"


def is_internal_backend_url(url: str) -> bool:
    """Whether `url` is a call to Django: its ORIGIN is a configured backend origin.

    Never a prefix test: `http://backend.test@evil.example` starts like the backend and is someone else's host.
    """
    settings = get_settings()
    origin = _origin_of(url)
    return origin is not None and origin in (_origin_of(settings.django_url), _origin_of(settings.api_base_url))


def storefront_proof_headers() -> dict[str, str]:
    """The secret Django and the storefront share, by which Django knows this server's calls; none if not configured."""
    token = get_settings().cache_purge_token
    return {"X-Internal-Token": token} if token else {}


def _query_text(value: Any) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, dict | list):
        return orjson.dumps(value).decode()
    return str(value)


def encode_query(query: Query) -> str:
    """`query` as an address carries it: a `None` is left out, a list repeats its name."""
    pairs = [
        (name, item)
        for name, value in query.items()
        for item in (value if isinstance(value, list | tuple) else [value])
        if item is not None
    ]
    return "&".join(
        f"{quote(name, safe=_QUERY_SAFE)}={quote(_query_text(value), safe=_QUERY_SAFE)}" for name, value in pairs
    )


def with_query(url: str, query: Query | None) -> str:
    encoded = encode_query(query or {})
    if not encoded:
        return url
    return f"{url}{'&' if '?' in url else '?'}{encoded}"


def read_body(response: httpx.Response) -> Any:
    """A response's body by its content type: JSON parsed, text as text, anything else as bytes, nothing as `None`."""
    if response.status_code in (204, 205, 304) or not response.content:
        return None
    content_type = response.headers.get("content-type", "").partition(";")[0].strip().lower()
    if not content_type or content_type == "application/json" or content_type.endswith("+json"):
        try:
            return orjson.loads(response.content)
        except orjson.JSONDecodeError:
            return response.text
    if content_type.startswith("text/") or content_type in ("application/xml", "application/xhtml", "image/svg"):
        return response.text
    return response.content


class BackendClient:
    """Calls made on behalf of one store, and usually of one visitor's request."""

    def __init__(self, tenant_host: str, locale: str | None = None, headers: Mapping[str, str] | None = None) -> None:
        self._tenant_host = tenant_host
        self._forwarded = {
            "X-Forwarded-Proto": "https",
            "X-Forwarded-Host": tenant_host,
            **({"X-Language": locale} if locale else {}),
            **(headers or {}),
        }

    async def __call__(
        self,
        url: str,
        method: str = "GET",
        query: Query | None = None,
        body: Any = None,
        headers: Mapping[str, str] | None = None,
        timeout: float | None = None,  # noqa: ASYNC109 - in milliseconds, part of the call's meaning
        **multipart: Any,
    ) -> Any:
        """The parsed body of the answer, `None` for an empty one. Raises `FetchError` for a status from 400 up."""
        return read_body(await self.raw(url, method, query, body, headers, timeout, **multipart))

    async def raw(
        self,
        url: str,
        method: str = "GET",
        query: Query | None = None,
        body: Any = None,
        headers: Mapping[str, str] | None = None,
        timeout: float | None = None,  # noqa: ASYNC109
        *,
        files: Any = None,
        form: Mapping[str, Any] | None = None,
    ) -> httpx.Response:
        """The answer itself, read to its end, for a route that needs its status or its headers."""
        method = method.upper()
        address = with_query(url, query)
        internal = is_internal_backend_url(address)
        reads = is_read(method, address)
        limit = timeout or (READ_LIMIT_MS if reads else WRITE_LIMIT_MS)
        clients = http_clients()
        if not internal:
            client = clients.others
        elif reads and limit <= READ_LIMIT_MS:
            client = clients.page_reads
        else:
            client = clients.django

        sent = httpx.Headers(dict(headers or {}))
        if internal:
            for name, value in self._forwarded.items():
                if name not in sent:
                    sent[name] = value
            sent.update(storefront_proof_headers())
        content = self._content(body, sent)
        request = client.build_request(method, address, headers=sent, content=content, files=files, data=form)

        deadline = time.monotonic() + limit / 1000
        tries = 1 if method in _PAYLOAD_METHODS else 2
        while True:
            tries -= 1
            error = await self._attempt(client, request, reads=reads, internal=internal, deadline=deadline)
            if isinstance(error, httpx.Response):
                return error
            if tries <= 0 or (error.status is not None and error.status not in _RETRIED_STATUSES):
                raise error

    @staticmethod
    def _content(body: Any, headers: httpx.Headers) -> bytes | str | None:
        if body is None or isinstance(body, bytes | str):
            return body
        headers.setdefault("content-type", "application/json")
        headers.setdefault("accept", "application/json")
        return orjson.dumps(body)

    async def _attempt(
        self, client: httpx.AsyncClient, request: httpx.Request, *, reads: bool, internal: bool, deadline: float
    ) -> httpx.Response | FetchError:
        if internal and reads and render_time_is_up():
            return self._failure(request, _GATEWAY_TIMEOUT, PAGE_OUT_OF_TIME)
        started = time.monotonic()
        try:
            async with asyncio.timeout(max(0.0, deadline - started)):
                response = await client.send(request)
        except TimeoutError:
            # The log names the call by its path: a query can hold an order's key.
            log.warn(
                action="django:timeout" if internal else "fetch:timeout",
                method=request.method,
                path=request.url.path,
                waitedMs=round((time.monotonic() - started) * 1000),
                store=self._tenant_host,
            )
            return self._failure(request, _GATEWAY_TIMEOUT, "Gateway Timeout")
        except httpx.HTTPError as error:
            return self._failure(request, None, f"{type(error).__name__}: {error}")
        if response.status_code >= 400:
            return self._failure(request, response.status_code, response.reason_phrase, response)
        if internal and response.is_redirect:
            # Django answers none of these calls with a redirect, and one followed would take the headers with it.
            return self._failure(request, None, "unexpected redirect")
        return response

    @staticmethod
    def _failure(
        request: httpx.Request, status: int | None, reason: str, response: httpx.Response | None = None
    ) -> FetchError:
        said = f"{status} {reason}" if status is not None else f"<no response> {reason}"
        return FetchError(
            status,
            read_body(response) if response is not None else None,
            response.headers if response is not None else None,
            status_text=reason if status is not None else "",
            message=f'[{request.method}] "{request.url}": {said}',
        )


def backend_fetch_for(
    tenant_host: str, locale: str | None = None, headers: Mapping[str, str] | None = None
) -> BackendClient:
    """A client for `tenant_host`'s store: what a cached function uses, since it has no request of its own."""
    return BackendClient(tenant_host, locale, headers)


def backend_fetch(ctx: RequestContext) -> BackendClient:
    """A client for the calls made while answering `ctx`."""
    return BackendClient(
        request_tenant_host(ctx),
        request_locale(ctx),
        {**client_identity_headers(ctx), "X-Correlation-ID": ctx.header("x-correlation-id") or ctx.request_id},
    )
