"""Validation of what a caller sent: the query, the body, the path's parameters. Each fails with the same 400."""

from typing import Any, Final

import orjson
from pydantic import ValidationError

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.issues import Issue, issues_of
from app.core.parser import adapter_of

_VALIDATION_FAILED: Final = "Validation failed"


class RequestValidationError(HttpError):
    """The request is malformed: client behaviour, almost always a bot's."""

    def __init__(self, issues: list[Issue]) -> None:
        super().__init__(
            400, _VALIDATION_FAILED, {"issues": issues, "message": _VALIDATION_FAILED}, status_text=_VALIDATION_FAILED
        )
        self.issues = issues


def request_validation_error(issues: list[Issue]) -> RequestValidationError:
    return RequestValidationError(issues)


def validate_request(data: Any, model: Any) -> Any:
    """`data` as `model` allows it, or the 400 of a malformed request."""
    adapter = adapter_of(model)
    try:
        return adapter.dump_python(adapter.validate_python(data), mode="json", by_alias=True)
    except ValidationError as error:
        raise RequestValidationError(issues_of(error, data)) from error


async def validated_query(ctx: RequestContext, model: Any) -> dict[str, Any]:
    return validate_request(ctx.query, model)


async def router_params(ctx: RequestContext, model: Any) -> dict[str, Any]:
    return validate_request(dict(ctx.path_params), model)


async def read_json(ctx: RequestContext) -> Any:
    """The JSON body, `None` for an empty one; a body that is not JSON is a 400."""
    body = await ctx.request.body()
    if not body:
        return None
    try:
        return orjson.loads(body)
    except orjson.JSONDecodeError as error:
        raise HttpError(400, "Invalid JSON body", status_text="Bad Request") from error


async def validated_body(ctx: RequestContext, model: Any) -> Any:
    return validate_request(await read_json(ctx), model)
