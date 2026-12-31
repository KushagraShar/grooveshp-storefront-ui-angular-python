"""The editor's AI assistant: the agent gateway's answers, handed on to the browser as they come."""

import asyncio
from collections.abc import AsyncIterator, Coroutine, Mapping
from typing import Any, Final, Literal

import httpx
import orjson
from starlette.requests import ClientDisconnect
from starlette.responses import Response, StreamingResponse

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.http_clients import http_clients
from app.core.parser import safe_parse
from app.core.tenant_host import request_tenant_host
from app.schemas.builder_assistant import AssistantUnavailable
from app.settings import get_settings

type GatewayEndpoint = Literal["/builder/assistant", "/builder/assistant/plan"]

# The most of a fault's body that is read to see whether it is the documented one.
_FAULT_BODY_MAX_BYTES: Final = 4096


async def _until_left[T](ctx: RequestContext, job: Coroutine[Any, Any, T]) -> T:
    """`job`, given up the moment the browser goes away: what the gateway runs for it is a paid model call."""

    async def leaving() -> None:
        while (await ctx.request.receive())["type"] != "http.disconnect":
            pass

    working, left = asyncio.ensure_future(job), asyncio.ensure_future(leaving())
    try:
        await asyncio.wait({working, left}, return_when=asyncio.FIRST_COMPLETED)
        if working.done():
            return working.result()
        raise ClientDisconnect
    finally:
        for task in (working, left):
            task.cancel()


async def _documented_fault(answer: httpx.Response) -> bytes | None:
    """The body of the gateway's one documented 5xx; `None` for any other, which can hold a dependency's diagnostics."""
    body = bytearray()
    try:
        async for chunk in answer.aiter_raw():
            body += chunk
            if len(body) > _FAULT_BODY_MAX_BYTES:
                return None
        is_documented, _ = safe_parse(orjson.loads(bytes(body)), AssistantUnavailable)
    except (httpx.HTTPError, orjson.JSONDecodeError):
        return None
    finally:
        await answer.aclose()
    return bytes(body) if is_documented else None


async def _answer_bytes(answer: httpx.Response) -> AsyncIterator[bytes]:
    try:
        async for chunk in answer.aiter_raw():
            yield chunk
    finally:
        # The browser went away: the gateway's request ends with it, and so does the model call.
        await answer.aclose()


async def ask_gateway(
    ctx: RequestContext, endpoint: GatewayEndpoint, headers: Mapping[str, str], body: Any
) -> Response:
    """Send `body` to one of the gateway's editor endpoints and answer its reply unbuffered: status, type and body.

    The gateway names the store by the request's real `Host`, and gets the staff token (in `headers`), which the
    browser never sees. A 4xx is its JSON refusal and goes through; a 5xx keeps its body to itself unless documented.
    """
    client = http_clients().django
    request = client.build_request(
        "POST",
        f"{get_settings().agent_gateway_url.rstrip('/')}{endpoint}",
        content=orjson.dumps(body),
        headers={
            **headers,
            "Host": request_tenant_host(ctx),
            "Content-Type": "application/json",
            "Accept": "text/event-stream, application/json",
            "Accept-Encoding": "identity",
        },
    )
    try:
        answer = await _until_left(ctx, client.send(request, stream=True))
    except httpx.HTTPError as error:
        raise HttpError(502, status_text="Assistant unreachable") from error

    status = answer.status_code
    if status >= 500:
        fault = await _documented_fault(answer)
        if fault is None:
            raise HttpError(status, status_text="Assistant unavailable")
        return Response(fault, status, {"Content-Type": "application/json", "Cache-Control": "private, no-store"})
    kept = {
        "Content-Type": answer.headers.get("content-type", "application/json"),
        "Cache-Control": "private, no-store, no-transform",
        # The stream is read as it is written, whatever sits between the server and the browser.
        "X-Accel-Buffering": "no",
    }
    if "retry-after" in answer.headers:
        kept["Retry-After"] = answer.headers["retry-after"]
    return StreamingResponse(_answer_bytes(answer), status, kept)
