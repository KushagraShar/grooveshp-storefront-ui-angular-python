"""Validation of what Django answered: a payload passes through its schema or the route fails loudly."""

from functools import cache
from typing import Any

import orjson
from pydantic import TypeAdapter, ValidationError

from app.core.exceptions import HttpError
from app.core.issues import Issue, issues_of
from app.shared.constants.http import UNREADABLE_ANSWER


class ResponseContractError(HttpError):
    """The payload we RECEIVED failed its schema.

    A malformed request and a drifted response are both a 4xx with issues, yet they are opposites: the first is the
    caller's, the second means that Django and the generated models have drifted, which is our fault and must never be
    filed as client behaviour. Hence a class of its own.
    """

    def __init__(self, status: int, message: str, issues: list[Issue]) -> None:
        # A `ZodError` as `JSON.stringify` writes it, which is what the source's contract error carried.
        body = {"name": "ZodError", "message": orjson.dumps(issues, option=orjson.OPT_INDENT_2).decode()}
        super().__init__(status, status_text=message, data=body)
        self.issues = issues


@cache
def adapter_of(model: Any) -> TypeAdapter[Any]:
    """The (one) validator of a model or of a type alias such as `list[Product]`."""
    return TypeAdapter(model)


def _through(adapter: TypeAdapter[Any], data: Any) -> Any:
    return adapter.dump_python(adapter.validate_python(data), mode="json", by_alias=True)


def parse_data_as(data: Any, model: Any, status: int = UNREADABLE_ANSWER, message: str = "Data parsing failed") -> Any:
    """`data` as `model` allows it, with the keys the model does not know dropped. JSON in, JSON out."""
    try:
        return _through(adapter_of(model), data)
    except ValidationError as error:
        raise ResponseContractError(status, message, issues_of(error, data)) from error


def safe_parse(data: Any, model: Any) -> tuple[bool, Any]:
    """Zod's `safeParse`: `(True, parsed)`, or `(False, None)`."""
    try:
        return True, _through(adapter_of(model), data)
    except ValidationError:
        return False, None
