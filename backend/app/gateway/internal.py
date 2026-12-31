"""Requests this server makes to itself, without a socket."""

from collections.abc import Mapping
from typing import Any, Final
from urllib.parse import unquote

from starlette.responses import Response
from starlette.types import ASGIApp, Message, Scope

from app.core.context import RequestContext

# Where the gateway leaves itself on a request, for one made on its behalf.
GATEWAY_SCOPE_KEY: Final = "storefront.gateway"

# What a request of the server's own takes over of the connection it serves.
_CONNECTION_KEYS: Final = ("type", "asgi", "http_version", "scheme", "server", "client", "root_path", "extensions")
# And of the request: for which store it is.
_ADDRESS_HEADERS: Final = ("host", "x-forwarded-host", "x-forwarded-for", "x-forwarded-proto", "x-ssr-secret")
# And who asks, unless the answer is for nobody in particular.
_VISITOR_HEADERS: Final = ("cookie", "authorization", "user-agent")


async def collect(app: ASGIApp, scope: Scope, body: bytes = b"") -> Response:
    """What `app` answers, whole."""
    start: Message = {}
    chunks: list[bytes] = []

    async def receive() -> Message:
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message: Message) -> None:
        if message["type"] == "http.response.start":
            start.update(message)
        elif message["type"] == "http.response.body":
            chunks.append(message.get("body", b""))

    await app(scope, receive, send)
    response = Response(b"".join(chunks), status_code=start["status"])
    response.raw_headers = list(start.get("headers", []))
    return response


async def internal_get(
    ctx: RequestContext, url: str, headers: Mapping[str, str] | None = None, *, anonymous: bool = False
) -> Response:
    """What this server answers at `url` (path and query) on the same store. A redirect is not followed.

    `anonymous`: without the visitor's cookies and sign-in, for an answer that anyone may be given.
    """
    names = _ADDRESS_HEADERS if anonymous else (*_ADDRESS_HEADERS, *_VISITOR_HEADERS)
    sent = {name: value for name in names if (value := ctx.header(name))} | dict(headers or {})
    # A cached route's context has lost its headers; the store it is for is the context's.
    sent["host"] = ctx.host
    path, _, query = url.partition("?")
    visit = ctx.request.scope
    scope: dict[str, Any] = {name: visit[name] for name in _CONNECTION_KEYS if name in visit} | {
        "method": "GET",
        "path": unquote(path),
        "raw_path": path.encode("latin-1"),
        "query_string": query.encode("latin-1"),
        "headers": [(name.encode("latin-1"), value.encode("latin-1")) for name, value in sent.items()],
    }
    return await collect(visit[GATEWAY_SCOPE_KEY], scope)
