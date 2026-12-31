"""Whether a store may use a text of its own for one of the catalogue."""

from typing import Any, Literal, TypedDict

from app.schemas.base import MISSING
from app.schemas.body.text_validate import TextValidateBody
from app.shared.utils.message_shape import MessageShape, analyze_message, same_shape
from app.texts.catalogue import find_text_entry

type TextRefusal = Literal["unknown_key", "locked_key", "syntax_error", "placeholder_mismatch"]


class RefusedText(TypedDict):
    """Why a store may not use a text: a stable code, and a sentence for whoever wrote it."""

    ok: Literal[False]
    code: TextRefusal
    detail: str


def _refused(code: TextRefusal, detail: str) -> RefusedText:
    return {"ok": False, "code": code, "detail": detail}


def _describe_difference(expected: MessageShape, actual: MessageShape) -> str:
    """What is missing from and what is extra in `actual` against the `expected` shape."""
    missing = [param for param in expected["params"] if param not in actual["params"]]
    unexpected = [param for param in actual["params"] if param not in expected["params"]]
    parts = []
    if missing:
        parts.append(f"missing {', '.join(missing)}")
    if unexpected:
        parts.append(f"unexpected {', '.join(unexpected)}")
    if expected["pluralCases"] != actual["pluralCases"]:
        parts.append(f"{actual['pluralCases']} plural case(s), expected {expected['pluralCases']}")
    return "; ".join(parts)


def _references(placeholders: dict[str, Any], locale: str) -> list[MessageShape]:
    """The shapes a text is held to: its own locale's default, or every other one where that has none."""
    own = placeholders.get(locale)
    return [own] if own else list(placeholders.values())


def validate_text(text: TextValidateBody) -> RefusedText | None:
    """Why the store may not use `text` for a text of the catalogue, or `None` when it may.

    No side effects: Django asks before it stores anything.
    """
    schema = None if text.schema is MISSING else text.schema
    entry = find_text_entry(text.namespace, text.key, schema)
    if entry is None:
        where = "" if schema is None else f' that the store "{schema}" renders'
        return _refused("unknown_key", f'The build has no text "{text.key}" in "{text.namespace}"{where}.')
    if entry["locked"]:
        return _refused("locked_key", f'"{text.key}" in "{text.namespace}" is locked: only the platform changes it.')
    errors, shape = analyze_message(text.value)
    if errors:
        return _refused("syntax_error", errors[0])
    for reference in _references(entry["placeholders"], text.locale):
        if not same_shape(reference, shape):
            return _refused("placeholder_mismatch", _describe_difference(reference, shape))
    return None
