"""Checks and rebuilds a block's settings against the schema its definition states.

The original's schemas are Zod's. `tools/export-catalogues` writes each as a descriptor (`block_definitions.json`), and
this parses with one as Zod does: a key the schema does not know is dropped (or refused, where the object is `closed`),
a wrong type stops the checks after it, and what is wrong is worded as Zod words it, since the log and the editor's
answers quote it.
"""

import functools
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any, Final

import orjson

from app.shared.constants.builder import BUILDER_ACTION_TARGETS
from app.shared.utils.number_text import number_text

type Schema = Mapping[str, Any]
type Path = tuple[str | int, ...]

_MAX_SAFE_INTEGER: Final = 2**53 - 1
# The longest copy under a hero's heading in any layout but `split`.
_HERO_SUBHEADING_MAX: Final = 500


@dataclass(frozen=True, slots=True)
class SchemaIssue:
    message: str
    path: Path = ()
    # Whether it leaves no value worth checking further (a wrong type), unlike a text too long.
    aborts: bool = True


class Undefined:
    """The value of a key that is not there, as Zod words it."""


UNDEFINED: Final = Undefined()


@dataclass(frozen=True, slots=True)
class ParseResult:
    value: Any
    issues: list[SchemaIssue]

    @property
    def success(self) -> bool:
        return not self.issues

    @property
    def is_aborted(self) -> bool:
        return any(issue.aborts for issue in self.issues)

    def error_text(self) -> str:
        """What is wrong, one line per problem with where it stands (Zod's `prettifyError`)."""
        lines: list[str] = []
        for issue in sorted(self.issues, key=lambda issue: len(issue.path)):
            lines.append(f"✖ {issue.message}")
            if issue.path:
                lines.append(f"  → at {_dot_path(issue.path)}")
        return "\n".join(lines)


def parse_settings(schema: Schema, value: Any) -> ParseResult:
    """`value` as `schema` allows it, or everything that is wrong with it."""
    issues: list[SchemaIssue] = []
    parsed = _parse(schema, value, issues)
    return ParseResult(parsed, issues)


def _quoted(value: Any) -> str:
    return f'"{value}"' if isinstance(value, str) else orjson.dumps(value).decode()


def _dot_path(path: Path) -> str:
    text = ""
    for step in path:
        if isinstance(step, int):
            text += f"[{step}]"
        elif re.search(r"[^\w$]", step, re.ASCII):
            text += f"[{orjson.dumps(step).decode()}]"
        else:
            text += f".{step}" if text else step
    return text


def utf16_length(text: str) -> int:
    """How long JavaScript counts a text: a character beyond the basic plane is two."""
    return len(text) + sum(character > "\uffff" for character in text)


def _type_name(value: Any) -> str:
    match value:
        case Undefined():
            return "undefined"
        case None:
            return "null"
        case bool():
            return "boolean"
        case str():
            return "string"
        case int() | float():
            return "number"
        case list():
            return "array"
        case _:
            return "object"


def _expected(kind: str, value: Any) -> SchemaIssue:
    return SchemaIssue(f"Invalid input: expected {kind}, received {_type_name(value)}")


def _is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


# --- one type each: the value rebuilt, with what is wrong added to `issues` ---


def _parse_string(_schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    if not isinstance(value, str):
        issues.append(_expected("string", value))
    return value


def _parse_number(_schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    if not _is_number(value):
        issues.append(_expected("number", value))
        return value
    # JSON's `5.0` is the number 5 to JavaScript.
    return int(value) if isinstance(value, float) and value.is_integer() else value


def _parse_boolean(_schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    if not isinstance(value, bool):
        issues.append(_expected("boolean", value))
    return value


def _parse_unknown(_schema: Schema, value: Any, _issues: list[SchemaIssue]) -> Any:
    return value


def _parse_choice(schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    values = schema["values"]
    if any(type(value) is type(allowed) and value == allowed for allowed in values):
        return value
    if len(values) == 1:
        issues.append(SchemaIssue(f"Invalid input: expected {_quoted(values[0])}"))
    else:
        issues.append(SchemaIssue(f"Invalid option: expected one of {'|'.join(map(_quoted, values))}"))
    return value


def _parse_array(schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    if not isinstance(value, list):
        issues.append(_expected("array", value))
        return value
    return [_parse_at(schema["of"], item, index, issues) for index, item in enumerate(value)]


def _parse_object(schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    if not isinstance(value, dict):
        issues.append(_expected("object", value))
        return value
    shape: Mapping[str, Schema] = schema["shape"]
    parsed = {
        name: _parse_at(field, value.get(name, UNDEFINED), name, issues)
        for name, field in shape.items()
        if name in value or not field.get("optional")
    }
    unknown = [name for name in value if name not in shape] if schema.get("closed") else []
    if unknown:
        issues.append(_unrecognized(unknown))
    return parsed


def _parse_record(schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    if not isinstance(value, dict):
        issues.append(_expected("record", value))
        return value
    names: Schema = schema["keys"]
    parsed: dict[str, Any] = {}
    unknown: list[str] = []
    for name, item in value.items():
        if parse_settings(names, name).success:
            parsed[name] = _parse_at(schema["of"], item, name, issues)
        elif names["type"] == "enum":
            unknown.append(name)
        else:
            issues.append(SchemaIssue("Invalid key in record", (name,)))
    if unknown:
        issues.append(_unrecognized(unknown))
    return parsed


def _parse_union(schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    tag = schema.get("on")
    if tag is not None:
        return _parse_tagged_union(schema, tag, value, issues)
    results = [parse_settings(option, value) for option in schema["options"]]
    fitting = next((result for result in results if result.success), None)
    # One option that all but fits says what is wrong; with none, or several, only that nothing fits.
    near = [result for result in results if not result.is_aborted]
    chosen = fitting or (near[0] if len(near) == 1 else None)
    if chosen is None:
        issues.append(SchemaIssue("Invalid input"))
        return value
    issues.extend(chosen.issues)
    return chosen.value


def _parse_tagged_union(schema: Schema, tag: str, value: Any, issues: list[SchemaIssue]) -> Any:
    if not isinstance(value, dict):
        issues.append(_expected("object", value))
        return value
    options = {name: option for option in schema["options"] for name in option["shape"][tag]["values"]}
    named = value.get(tag)
    if not isinstance(named, str) or named not in options:
        expected = " | ".join(f"'{name}'" for name in options)
        issues.append(SchemaIssue(f"Invalid discriminator value. Expected {expected}", (tag,)))
        return value
    return _parse(options[named], value, issues)


def _unrecognized(names: list[str]) -> SchemaIssue:
    plural = "s" if len(names) > 1 else ""
    return SchemaIssue(f"Unrecognized key{plural}: {', '.join(map(_quoted, names))}", aborts=False)


_PARSERS: Final[dict[str, Callable[[Schema, Any, list[SchemaIssue]], Any]]] = {
    "string": _parse_string,
    "number": _parse_number,
    "boolean": _parse_boolean,
    "unknown": _parse_unknown,
    "enum": _parse_choice,
    "literal": _parse_choice,
    "array": _parse_array,
    "object": _parse_object,
    "record": _parse_record,
    "union": _parse_union,
}


# --- what a value of the right type is held to ---


def _check_length(name: str, limit: int, value: Any) -> SchemaIssue | None:
    if isinstance(value, str):
        length, kind, unit = utf16_length(value), "string", "characters"
    elif isinstance(value, list):
        length, kind, unit = len(value), "array", "items"
    else:
        return None
    if name == "max" and length > limit:
        return SchemaIssue(f"Too big: expected {kind} to have <={limit} {unit}", aborts=False)
    if name == "min" and length < limit:
        return SchemaIssue(f"Too small: expected {kind} to have >={limit} {unit}", aborts=False)
    return None


def _check_number(name: str, limit: Any, value: float) -> SchemaIssue | None:
    if name == "integer":
        if not isinstance(value, int):
            return SchemaIssue("Invalid input: expected int, received number")
        if abs(value) > _MAX_SAFE_INTEGER:
            size, sign = ("big", "<=") if value > 0 else ("small", ">=-")
            return SchemaIssue(f"Too {size}: expected int to be {sign}{_MAX_SAFE_INTEGER}", aborts=False)
    if name == "max" and value > limit:
        return SchemaIssue(f"Too big: expected number to be <={number_text(limit)}", aborts=False)
    if name == "min" and value < limit:
        return SchemaIssue(f"Too small: expected number to be >={number_text(limit)}", aborts=False)
    return None


@functools.cache
def _pattern(source: str) -> re.Pattern[str]:
    # `$` is the very end in JavaScript, where Python also takes it before a last line break.
    return re.compile(rf"{source.removesuffix('$')}\Z" if source.endswith("$") else source, re.ASCII)


def _check_pattern(pattern: Mapping[str, str], value: str) -> SchemaIssue | None:
    if _pattern(pattern["source"]).search(value):
        return None
    message = f"Invalid string: must match pattern /{pattern['source']}/{pattern['flags']}"
    return SchemaIssue(message, aborts=False)


def _split_subheading(value: Mapping[str, Any]) -> SchemaIssue | None:
    """A hero's copy may be long only where it stands beside the picture."""
    subheading = value.get("subheading")
    if value.get("layout") == "split" or subheading is None or utf16_length(subheading) <= _HERO_SUBHEADING_MAX:
        return None
    return SchemaIssue(
        f"Too big: expected string to have <={_HERO_SUBHEADING_MAX} characters", ("subheading",), aborts=False
    )


def _mark_shown(value: Mapping[str, Any]) -> SchemaIssue | None:
    """A trust badge without a picture and without an icon would be an empty box."""
    return None if "image" in value or value.get("icon") else SchemaIssue("needs image or icon", aborts=False)


def _one_target(value: Mapping[str, Any]) -> SchemaIssue | None:
    """A button follows a link or does something, never both."""
    if "to" in value and "action" in value:
        return SchemaIssue("holds a link or an action, not both", aborts=False)
    return None


def _own_action_target(value: Mapping[str, Any]) -> SchemaIssue | None:
    """An action names the one thing its kind acts on: a target another kind left behind is a reference nobody sees."""
    own = BUILDER_ACTION_TARGETS[value["kind"]]
    if all((target in value) == (target == own) for target in BUILDER_ACTION_TARGETS.values()):
        return None
    return SchemaIssue("needs its own target and no other", aborts=False)


# The hand-written rules of the original's blocks, by the name the descriptor gives each.
REFINEMENTS: Final[dict[str, Callable[[Mapping[str, Any]], SchemaIssue | None]]] = {
    "split_subheading": _split_subheading,
    "mark_shown": _mark_shown,
    "one_target": _one_target,
    "own_action_target": _own_action_target,
}


def _check(schema: Schema, value: Any, *, is_aborted: bool) -> list[SchemaIssue]:
    """What `value` breaks of what its type is held to, in the order the schema states it."""
    found: list[SchemaIssue] = []
    has_length = schema["type"] in ("string", "array")
    for name, held_to in schema.items():
        issue: SchemaIssue | None = None
        if name in ("min", "max") and has_length:
            # A length is checked even in a list with a bad entry.
            issue = _check_length(name, held_to, value)
        elif is_aborted:
            continue
        elif name in ("integer", "min", "max"):
            issue = _check_number(name, held_to, value)
        elif name == "pattern":
            issue = _check_pattern(held_to, value)
        elif name == "refine":
            issue = REFINEMENTS[held_to](value)
        if issue is not None:
            found.append(issue)
            is_aborted = is_aborted or issue.aborts
    return found


def _parse(schema: Schema, value: Any, issues: list[SchemaIssue]) -> Any:
    own: list[SchemaIssue] = []
    parsed = _PARSERS[schema["type"]](schema, value, own)
    own.extend(_check(schema, parsed, is_aborted=any(issue.aborts for issue in own)))
    issues.extend(own)
    return parsed


def _parse_at(schema: Schema, value: Any, step: str | int, issues: list[SchemaIssue]) -> Any:
    """What stands at `step` of an object or a list, its problems placed there."""
    own: list[SchemaIssue] = []
    parsed = _parse(schema, value, own)
    issues.extend(SchemaIssue(issue.message, (step, *issue.path), issue.aborts) for issue in own)
    return parsed
