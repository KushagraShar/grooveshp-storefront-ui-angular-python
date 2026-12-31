"""Pipes an upload to Django without holding it: the body goes through as it arrives, the answer comes back as it is."""

from collections.abc import AsyncIterator, Mapping
from typing import Final

import httpx
from starlette.responses import StreamingResponse

from app.core.backend_fetch import storefront_proof_headers
from app.core.context import RequestContext
from app.core.error import refuse_upstream_fault
from app.core.exceptions import FetchError
from app.core.http_clients import http_clients
from app.core.locale import request_locale
from app.core.tenant_host import request_tenant_host

# Headers of one hop, and those the client library sets for the next one.
_NOT_FORWARDED: Final = frozenset(
    {"transfer-encoding", "accept-encoding", "connection", "keep-alive", "upgrade", "expect", "host", "accept"}
)
_NOT_RETURNED: Final = frozenset({"content-encoding", "content-length", "transfer-encoding", "connection"})


async def proxy_upload(ctx: RequestContext, url: str, headers: Mapping[str, str] | None = None) -> StreamingResponse:
    """The visitor's request, sent on to Django at `url` with the store, the language and this server's proof.

    Django's refusals reach the browser as they are; a fault does not (`refuse_upstream_fault`). The body is never read
    into this process, so nothing about it is checked here: Django re-derives its size from the bytes it stores.
    """
    sent = httpx.Headers({name: value for name, value in ctx.headers.items() if name not in _NOT_FORWARDED})
    sent.update(headers or {})
    sent.update(
        {
            **storefront_proof_headers(),
            # `SECURE_SSL_REDIRECT` would redirect an in-cluster request, and a redirect loses the body.
            "X-Forwarded-Proto": "https",
            "X-Forwarded-Host": request_tenant_host(ctx),
            "X-Language": request_locale(ctx),
        }
    )
    client = http_clients().uploads
    request = client.build_request(ctx.method, url, headers=sent, content=ctx.request.stream())
    try:
        response = await client.send(request, stream=True)
    except httpx.HTTPError as error:
        raise FetchError(
            502, status_text="Bad Gateway", message=f"[{ctx.method}] {request.url.path}: {error}"
        ) from error
    if response.status_code >= 500:
        await response.aclose()
        refuse_upstream_fault(response.status_code)

    async def body() -> AsyncIterator[bytes]:
        try:
            async for chunk in response.aiter_bytes():
                yield chunk
        finally:
            await response.aclose()

    returned = StreamingResponse(body(), status_code=response.status_code)
    for name, value in response.headers.multi_items():
        if name.lower() not in _NOT_RETURNED:
            returned.headers.append(name, value)
    return returned
