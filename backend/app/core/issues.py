"""A model's validation errors as the issues Zod reports: `{code, path, message, ...}`.

The storefront app and the logs read `data.issues`, so their shape is part of the API. An issue names the field, the
rule and the reason, never the value, which for a drifted response would be customer data.
"""

from typing import Any, Final

from pydantic import ValidationError
from pydantic_core import ErrorDetails

type Issue = dict[str, Any]

_EXPECTED: Final[dict[str, str]] = {
    "string_type": "string",
    "int_type": "int",
    "int_from_float": "int",
    "float_type": "number",
    "bool_type": "boolean",
    "list_type": "array",
    "dict_type": "record",
    "model_type": "object",
    "model_attributes_type": "object",
    "none_required": "null",
}
_BOUNDS: Final[dict[str, tuple[str, str, str]]] = {
    # error type -> (its bound in the context, Zod's code, Zod's words)
    "string_too_short": ("min_length", "too_small", "Too small: expected string to have >={} characters"),
    "string_too_long": ("max_length", "too_big", "Too big: expected string to have <={} characters"),
    "too_short": ("min_length", "too_small", "Too small: expected array to have >={} items"),
    "too_long": ("max_length", "too_big", "Too big: expected array to have <={} items"),
    "greater_than": ("gt", "too_small", "Too small: expected number to be >{}"),
    "greater_than_equal": ("ge", "too_small", "Too small: expected number to be >={}"),
    "less_than": ("lt", "too_big", "Too big: expected number to be <{}"),
    "less_than_equal": ("le", "too_big", "Too big: expected number to be <={}"),
}


def _received(value: object) -> str:
    match value:
        case None:
            return "null"
        case bool():
            return "boolean"
        case str():
            return "string"
        case int() | float():
            return "number"
        case list() | tuple():
            return "array"
        case _:
            return "object"


def _path_in(data: object, location: tuple[int | str, ...], *, missing: bool) -> tuple[int | str, ...]:
    """The part of a location that is in the data: pydantic names a union's member and a constraint in it too."""
    path: list[int | str] = []
    for index, step in enumerate(location):
        is_last = index == len(location) - 1
        if isinstance(data, dict) and (step in data or (missing and is_last)):
            data = data.get(step)
        elif isinstance(data, list) and isinstance(step, int) and step < len(data):
            data = data[step]
        else:
            continue
        path.append(step)
    return tuple(path)


def _issue(error: ErrorDetails, path: tuple[int | str, ...]) -> Issue:
    kind = error["type"]
    context = error.get("ctx") or {}
    if kind == "missing":
        message = "Invalid input: expected nonoptional, received undefined"
        return {"code": "invalid_type", "path": list(path), "message": message}
    if kind in _EXPECTED:
        expected = _EXPECTED[kind]
        message = f"Invalid input: expected {expected}, received {_received(error['input'])}"
        return {"expected": expected, "code": "invalid_type", "path": list(path), "message": message}
    if kind in _BOUNDS:
        bound, code, words = _BOUNDS[kind]
        limit = context.get(bound)
        return {"code": code, "path": list(path), "message": words.format(limit)}
    if kind == "string_pattern_mismatch":
        pattern = context.get("pattern")
        message = f"Invalid string: must match pattern /{pattern}/"
        return {"code": "invalid_format", "format": "regex", "path": list(path), "message": message}
    if kind in ("literal_error", "enum"):
        message = (
            f"Invalid option: expected one of {context.get('expected', '').replace(' or ', '|').replace(', ', '|')}"
        )
        return {"code": "invalid_value", "path": list(path), "message": message.replace("'", '"')}
    return {"code": "custom", "path": list(path), "message": error["msg"].removeprefix("Value error, ")}


def issues_of(error: ValidationError, data: object) -> list[Issue]:
    """One issue per field. A value that fits no member of a union is one `invalid_union`, not one error per member."""
    by_path: dict[tuple[int | str, ...], list[ErrorDetails]] = {}
    for detail in error.errors(include_url=False):
        path = _path_in(data, detail["loc"], missing=detail["type"] == "missing")
        by_path.setdefault(path, []).append(detail)
    return [
        _issue(details[0], path)
        if len(details) == 1
        else {"code": "invalid_union", "path": list(path), "message": "Invalid input"}
        for path, details in by_path.items()
    ]
