"""The answer to a failure: JSON for the app and other programs, the storefront's error page for a person."""

from typing import Any

from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse, PlainTextResponse, Response

from app.core.context import RequestContext
from app.core.error import CLIENT_CLOSED_REQUEST, error_body, handle_error
from app.core.exceptions import HttpError
from app.core.log import log
from app.core.robots import NOT_INDEXED
from app.gateway.pages import as_response
from app.gateway.ssr import render_page


def _wants_page(ctx: RequestContext) -> bool:
    """Whether a person is behind the request: the browser loads a document, or takes HTML and is no script."""
    if ctx.path == "/api" or ctx.path.startswith("/api/"):
        return False
    if ctx.header("sec-fetch-dest") == "document" or ctx.header("sec-fetch-mode") == "navigate":
        return True
    if ctx.headers.get("x-requested-with", "").lower() == "xmlhttprequest":
        return False
    return "text/html" in ctx.headers.get("accept", "")


async def answer_failure(ctx: RequestContext, failure: BaseException) -> Response:
    """The response to anything a request raised, wherever it was raised."""
    if isinstance(failure, HTTPException):
        # The router's own refusal: a method the route does not take.
        failure = HttpError(failure.status_code, status_text=failure.detail, headers=failure.headers)
    try:
        return await handle_error(ctx, failure)
    except HttpError as error:
        if _wants_page(ctx) and error.status != CLIENT_CLOSED_REQUEST:
            return await _error_page(ctx, error)
        return JSONResponse(error_body(ctx, error), status_code=error.status, headers=error.headers)


async def _error_page(ctx: RequestContext, error: HttpError) -> Response:
    """The app's error page at the address that failed."""
    said: dict[str, Any] = {name: value for name, value in error_body(ctx, error).items() if name != "url"}
    try:
        page = await render_page(ctx, ctx.url, error=said)
    except Exception as failure:
        # A failure must not be answered with another one: plain text is the last resort.
        log.error("ssr", "The error page could not be rendered", url=ctx.path, error=failure)
        headers = {"x-robots-tag": NOT_INDEXED}
        return PlainTextResponse(f"{error.status} {said['message']}", status_code=error.status, headers=headers)
    return as_response(page)
