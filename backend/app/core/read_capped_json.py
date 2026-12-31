"""Reads a JSON body that must not pass a size, whatever its `Content-Length` says."""

from typing import Any

import orjson

from app.core.context import RequestContext
from app.core.exceptions import HttpError


async def read_capped_json(ctx: RequestContext, max_bytes: int) -> Any:
    """The body, or a 413 the moment more than `max_bytes` have arrived: a body of any size is never held.

    A declared length over the cap is refused before a byte is read. A body that is not JSON is a 400.
    """
    declared = ctx.header("content-length") or ""
    if declared.isdigit() and int(declared) > max_bytes:
        raise HttpError(413, status_text="The request is too large")
    body = bytearray()
    async for chunk in ctx.request.stream():
        body += chunk
        if len(body) > max_bytes:
            raise HttpError(413, status_text="The request is too large")
    try:
        return orjson.loads(bytes(body))
    except orjson.JSONDecodeError as error:
        raise HttpError(400, status_text="Invalid JSON body") from error
