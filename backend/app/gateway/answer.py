"""The way out of every response: what the request's context and the store say of it is added here, once."""

from typing import Final

from starlette.datastructures import MutableHeaders
from starlette.types import Message, Send

from app.core.context import RequestContext
from app.core.edge_cache import apply_cache_headers
from app.gateway.store_redirects import REDIRECT_CACHE_CONTROL, store_redirect
from app.shared.constants.degraded_render import DEGRADED_RENDER_HEADER

# What a page says of itself, which a redirect in its place must not: with the 404's validators a browser would
# revalidate its way back to an old target by a 304.
_OF_THE_PAGE: Final = ("etag", "last-modified", "content-type", "content-encoding", "x-robots-tag")


class Answer:
    """Wraps the server's `send` for one request."""

    def __init__(self, ctx: RequestContext, send: Send) -> None:
        self._ctx = ctx
        self._send = send
        self._without_body = ctx.method == "HEAD"
        self.status: int | None = None

    @property
    def has_started(self) -> bool:
        return self.status is not None

    async def send(self, message: Message) -> None:
        if message["type"] == "http.response.start":
            await self._start(message)
        elif message["type"] == "http.response.body" and self._without_body:
            await self._send({**message, "body": b""})
        else:
            await self._send(message)

    async def _start(self, message: Message) -> None:
        ctx = self._ctx
        status: int = message["status"]
        headers = MutableHeaders(raw=list(message.get("headers", [])))
        redirect = await store_redirect(ctx) if status == 404 else None
        if redirect is not None:
            for name in _OF_THE_PAGE:
                del headers[name]
        for name, value in ctx.response_headers.items():
            # The robots rule is that of the address: a page that states its own keeps it.
            if name != "x-robots-tag" or name not in headers:
                headers[name] = value
        degraded = headers.get(DEGRADED_RENDER_HEADER) is not None
        del headers[DEGRADED_RENDER_HEADER]

        if redirect is None:
            apply_cache_headers(ctx, status, headers, degraded=degraded)
        else:
            status = redirect.status
            headers["location"] = redirect.location
            headers["cache-control"] = REDIRECT_CACHE_CONTROL
            headers["content-length"] = "0"
            self._without_body = True
        for cookie in ctx.response_cookies():
            headers.append("set-cookie", cookie)
        self.status = status
        await self._send({**message, "status": status, "headers": headers.raw})
