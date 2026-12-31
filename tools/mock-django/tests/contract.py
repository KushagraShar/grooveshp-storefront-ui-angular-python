"""Checks answers against the API's own OpenAPI document, so that the mock cannot drift from the contract."""

import json
import re
from datetime import date, datetime
from functools import cache
from pathlib import Path
from typing import Any
from uuid import UUID

Schema = dict[str, Any]
DOCUMENT = Path(__file__).parents[3] / "backend" / "openapi" / "schema.json"
TYPES: dict[str, tuple[type, ...]] = {
    "string": (str,),
    "integer": (int,),
    "number": (int, float),
    "boolean": (bool,),
    "array": (list,),
    "object": (dict,),
    "null": (type(None),),
}
FORMATS = {"uuid": UUID, "date-time": datetime.fromisoformat, "date": date.fromisoformat}


@cache
def document() -> Schema:
    return json.loads(DOCUMENT.read_text(encoding="utf-8"))


@cache
def _operations() -> list[tuple[re.Pattern[str], Schema]]:
    """The paths as patterns, the ones without parameters first: `/order/my_orders` is not an order's id."""
    paths = sorted(document()["paths"].items(), key=lambda item: item[0].count("{"))
    return [(re.compile(re.sub(r"\\\{\w+\\\}", "[^/]+", re.escape(path))), item) for path, item in paths]


def problems(method: str, path: str, status: int, body: Any) -> list[str]:
    """What the contract says against this answer; empty when it fits."""
    item = next((item for pattern, item in _operations() if pattern.fullmatch(path) and method.lower() in item), None)
    if item is None:
        return [f"the contract has no {method} {path}"]
    answer = item[method.lower()]["responses"].get(str(status))
    if answer is None:
        return [f"{method} {path} has no {status} answer"]
    content = next(iter(answer.get("content", {}).values()), None)
    return [] if content is None else _against(content["schema"], body, "$")


def _against(schema: Schema, value: Any, at: str) -> list[str]:
    if value is None and schema.get("nullable"):
        return []
    if "$ref" in schema:
        return _against(document()["components"]["schemas"][schema["$ref"].rpartition("/")[2]], value, at)
    for part in schema.get("allOf", []):
        if found := _against(part, value, at):
            return found
    if choices := schema.get("oneOf") or schema.get("anyOf"):
        found = [_against(choice, value, at) for choice in choices]
        return [] if any(not each for each in found) else min(found, key=len)
    if "enum" in schema:
        return [] if value in schema["enum"] else [f"{at}: {value!r} is none of {schema['enum']}"]
    kinds = schema.get("type")
    if kinds is None:
        return []
    return _of_type([kinds] if isinstance(kinds, str) else kinds, schema, value, at)


def _of_type(kinds: list[str], schema: Schema, value: Any, at: str) -> list[str]:
    allowed = tuple(kind for name in kinds for kind in TYPES[name])
    if not isinstance(value, allowed) or (isinstance(value, bool) and "boolean" not in kinds):
        return [f"{at}: {value!r} is no {' or '.join(kinds)}"]
    match value:
        case dict():
            return _object(schema, value, at)
        case list():
            return [found for i, each in enumerate(value) for found in _against(schema["items"], each, f"{at}[{i}]")]
        case str():
            return _text(schema, value, at)
        case int() | float():
            low, high = schema.get("minimum", value), schema.get("maximum", value)
            return [] if low <= value <= high else [f"{at}: {value} is not between {low} and {high}"]
    return []


def _object(schema: Schema, value: Schema, at: str) -> list[str]:
    fields, others = schema.get("properties", {}), schema.get("additionalProperties", True)
    found = [f"{at}.{name} is missing" for name in schema.get("required", []) if name not in value]
    for name, each in value.items():
        if name in fields:
            found += _against(fields[name], each, f"{at}.{name}")
        elif isinstance(others, dict):
            found += _against(others, each, f"{at}.{name}")
        elif fields:
            found.append(f"{at}.{name} is not in the contract")
    return found


def _text(schema: Schema, value: str, at: str) -> list[str]:
    if len(value) > schema.get("maxLength", len(value)):
        return [f"{at}: longer than {schema['maxLength']}"]
    if "pattern" in schema and not re.search(schema["pattern"], value):
        return [f"{at}: {value!r} does not match {schema['pattern']}"]
    read = FORMATS.get(schema.get("format", ""))
    try:
        if read:
            read(value)
    except ValueError:
        return [f"{at}: {value!r} is no {schema['format']}"]
    return []
