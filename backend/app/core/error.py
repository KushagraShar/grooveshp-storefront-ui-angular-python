"""How a failure is answered: the one place that maps an error to a response.

Every failed request ends here, whether it raised (the gateway calls `handle_error`) or called one of these itself. The
client sees ONE shape: an upstream 4xx with a body goes through verbatim with Django's status, so `error.data` is
Django's body; anything else is `{url, status, statusCode, statusText, statusMessage, message, error, data?}`. A 5xx
never forwards its body, which can leak a dependency's diagnostics.
"""

import math
from collections.abc import Mapping
from typing import Any, Final, NoReturn

from starlette.requests import ClientDisconnect
from starlette.responses import JSONResponse, Response

from app.core.all_auth_tokens import without_all_auth_tokens
from app.core.context import RequestContext
from app.core.exceptions import FetchError, HttpError
from app.core.http_status import is_client_error
from app.core.issues import Issue
from app.core.log import log
from app.core.parser import ResponseContractError, safe_parse
from app.core.validation import RequestValidationError
from app.schemas import allauth
from app.shared.constants.http import SESSION_REPLACED

__all__ = [
    "CLIENT_CLOSED_REQUEST",
    "FetchError",
    "HttpError",
    "error_body",
    "forward_all_auth_flow",
    "forward_upstream_documented_error",
    "handle_all_auth_error",
    "handle_error",
    "is_all_auth_error",
    "refuse_upstream_fault",
]

# nginx's "Client Closed Request": the client went away before it was answered. Nobody reads the answer; the status is
# for the logs, where a 4xx is a warning and not a server fault.
CLIENT_CLOSED_REQUEST: Final = 499

# One reason phrase per status an allauth answer can carry.
_ALL_AUTH_STATUS_TEXT: Final[dict[int, str]] = {
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    409: "Conflict",
    410: "Gone",
    429: "Too Many Requests",
}


def _failing_route(ctx: RequestContext) -> dict[str, str]:
    """Which route failed, without what was sent: only the path survives."""
    return {"method": ctx.method, "route": ctx.path}


def _issue_digest(issues: list[Issue]) -> list[dict[str, Any]]:
    """Field, rule and reason, never the value."""
    return [
        {
            "path": ".".join(str(step) for step in issue.get("path", [])),
            "code": issue.get("code"),
            "message": issue.get("message"),
        }
        for issue in issues
    ]


# --- allauth's error bodies ---


def _status_of(data: object) -> object:
    return data.get("status") if isinstance(data, dict) else None


def _is_bad_response(data: object) -> bool:
    # The document leaves `status` and `errors` optional on its 400 body, so any object would parse.
    ok, parsed = safe_parse(data, allauth.AllAuthErrorResponse)
    return ok and parsed.get("status") == 400 and "errors" in parsed


def _is_not_authenticated(data: object) -> bool:
    return safe_parse(data, allauth.AllAuthAuthenticationResponse)[0]


def _is_invalid_session(data: object) -> bool:
    return safe_parse(data, allauth.AllAuthSessionGoneResponse)[0]


def _is_totp_not_found(data: object) -> bool:
    meta = data.get("meta") if isinstance(data, dict) else None
    return _status_of(data) == 404 and isinstance(meta, dict) and "secret" in meta


def is_all_auth_body(data: object) -> bool:
    """Whether `data` is one of the bodies allauth answers a refusal with."""
    return (
        _is_bad_response(data)
        or _is_not_authenticated(data)
        or _is_invalid_session(data)
        or safe_parse(data, allauth.AllAuthForbiddenResponse)[0]
        or _is_totp_not_found(data)
        or safe_parse(data, allauth.AllAuthConflictResponse)[0]
        or _status_of(data) == 429
    )


def is_all_auth_error(error: BaseException) -> bool:
    return isinstance(error, FetchError | HttpError) and is_all_auth_body(error.data)


def _pending_flow_of(data: Mapping[str, Any]) -> dict[str, Any] | None:
    inner = data.get("data")
    flows = inner.get("flows") if isinstance(inner, dict) else None
    return next((flow for flow in flows or [] if isinstance(flow, dict) and flow.get("is_pending")), None)


# --- mapping ---


def _reject(ctx: RequestContext, error: BaseException) -> HttpError:
    """The error `error` is answered with, logged once for what it is."""
    match error:
        case ClientDisconnect():
            # The client closed the request: nothing went wrong here, and there is no one to answer.
            log.warn(action="request:aborted", **_failing_route(ctx))
            return HttpError(CLIENT_CLOSED_REQUEST, status_text="Client Closed Request")
        case RequestValidationError():
            log.warn(action="validation:request", **_failing_route(ctx), issues=_issue_digest(error.issues))
            return error
        case ResponseContractError():
            log.error(action="validation:response", **_failing_route(ctx), issues=_issue_digest(error.issues))
            return error
        case FetchError():
            # A 4xx from Django is client behaviour (a wrong password, an unknown id); a 5xx is a fault.
            write = log.warn if is_client_error(error.status) else log.error
            write(action="upstream:fetch", error=error.message)
            status = error.status or 500
            # An allauth body carries the session's tokens, which stay on the server.
            data = without_all_auth_tokens(error.data) if status < 500 else None
            return HttpError(status, data=data, status_text=error.status_text or error.message)
        case HttpError():
            write = log.warn if is_client_error(error.status) else log.error
            write(action="http", error=error.message)
            return error
        case _:
            log.error(action="unhandled", **_failing_route(ctx), error=error)
            return HttpError(500, status_text="Internal Server Error")


async def handle_error(ctx: RequestContext, error: BaseException) -> Response:
    """Answer a failed route: returns Django's own 4xx body, raises the mapped `HttpError` for everything else.

    A 401 for a token that was replaced while the request was out, or that the browser may still send, is no word on
    the shopper's sign-in: it is a `SESSION_REPLACED`, with when to ask again in `Retry-After`.
    """
    from app.core.user_session import session_judged_in

    if isinstance(error, FetchError):
        judged_in = await session_judged_in(ctx) if error.status == 401 else None
        if judged_in is not None:
            ctx.response_headers["Retry-After"] = str(math.ceil(judged_in / 1000))
            raise _reject(ctx, HttpError(SESSION_REPLACED, status_text="Session Replaced")) from error
        if is_client_error(error.status) and error.data is not None:
            log.warn(action="upstream:fetch", error=error.message, data=error.data)
            return JSONResponse(error.data, status_code=error.status or 400)
    raise _reject(ctx, error) from error


def refuse_upstream_fault(status: int) -> None:
    """For a route that pipes Django's reply: a refusal goes through as written, a 5xx never reaches the browser."""
    if status >= 500:
        raise HttpError(status, status_text="Upstream error")


async def forward_upstream_documented_error(ctx: RequestContext, error: BaseException, model: Any) -> Response:
    """Return an upstream 5xx whose body `model` documents (the courier's 503), like a 4xx; else `handle_error`."""
    if isinstance(error, FetchError) and error.status is not None and error.status >= 500:
        documented, data = safe_parse(error.data, model)
        if documented:
            log.warn(action="upstream:fetch", error=error.message, data=data)
            return JSONResponse(data, status_code=error.status)
    return await handle_error(ctx, error)


async def _sync_all_auth_session(ctx: RequestContext, error: BaseException) -> None:
    """Bring the sealed session in line with what allauth refused: new tokens are kept, an expired session ends."""
    from app.core.auth import store_all_auth_tokens
    from app.core.user_session import end_user_session

    if not isinstance(error, FetchError | HttpError) or not is_all_auth_body(error.data):
        log.error(action="auth:unexpected", error=error)
        return
    data = error.data
    # A 401 may be allauth's "go on to the next step" (a code sent, a second factor) and no failure at all.
    pending = _pending_flow_of(data)
    log.info(
        tag="auth",
        message=f"allauth response: status {data.get('status')}",
        pendingFlow=pending.get("id") if pending else None,
    )

    if data.get("status") == 410:
        log.info("auth", "Session expired (410), clearing user session")
        await end_user_session(ctx, "expired")
    elif _is_not_authenticated(data) or _is_invalid_session(data):
        meta = data.get("meta") or {}
        session_token, access_token = meta.get("session_token"), meta.get("access_token")
        if session_token or access_token:
            await store_all_auth_tokens(ctx, session_token=session_token, access_token=access_token)
        else:
            # allauth names a session token only when it changed: an absent one means "keep using yours". Clearing it
            # here once wiped the pending sign-in between the code and the second factor.
            log.info("auth", "No token change in allauth response, keeping stored session token")

    for name in ("X-Session-Token", "Authorization"):
        if name in ctx.response_headers:
            del ctx.response_headers[name]


async def handle_all_auth_error(ctx: RequestContext, error: BaseException) -> NoReturn:
    """Raise what an allauth route answers a failure with, once the session is in line with it."""
    if not isinstance(error, ClientDisconnect):
        await _sync_all_auth_session(ctx, error)
    raise _reject(ctx, error) from error


async def forward_all_auth_flow(ctx: RequestContext, error: BaseException) -> Response:
    """Return an allauth 4xx as the body its client reads, `error.data.data`; raise anything else.

    These bodies ARE the API: a 401 with a pending flow means "go on to the next step", a 400 carries the `errors` the
    client words its messages from. A 401 without a pending flow is allauth's terminal "you are not signed in" and
    takes the raise path, or the client would end a sign-in that an anonymous visitor never had.
    """
    if isinstance(error, FetchError | HttpError) and is_all_auth_body(error.data):
        status = error.data.get("status")
        if is_client_error(status) and (status != 401 or _pending_flow_of(error.data) is not None):
            await _sync_all_auth_session(ctx, error)
            body = {
                "statusCode": status,
                "statusMessage": _ALL_AUTH_STATUS_TEXT.get(status),
                "data": without_all_auth_tokens(error.data),
            }
            return JSONResponse(body, status_code=status)
    await handle_all_auth_error(ctx, error)


def error_body(ctx: RequestContext, error: HttpError) -> dict[str, Any]:
    """The JSON of an error, as the source's error handler wrote it."""
    short = error.status_text
    message = error.message or short or "Internal Server Error"
    body = {
        "url": ctx.path,
        "status": error.status,
        "statusCode": error.status,
        "statusText": message,
        "statusMessage": short or message,
        "message": message,
        "error": True,
    }
    return body if error.data is None else {**body, "data": error.data}
