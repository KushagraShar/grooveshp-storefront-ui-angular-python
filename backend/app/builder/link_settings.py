"""Visits the settings of a node that some pointers name: its links, or its icons."""

from collections.abc import Callable, Iterable, Sequence
from typing import Any, Final

from app.builder.nodes import Settings
from app.builder.pointers import format_pointer, parse_pointer


class _RemoveLink:
    """What a visitor answers to take the setting out."""


REMOVE_LINK: Final = _RemoveLink()

type Visit = Callable[[Any, str], Any]


def _apply(value: Any, segments: Sequence[str], path: tuple[str | int, ...], visit: Visit) -> Any:
    if not segments:
        return visit(value, format_pointer(path))
    head, *rest = segments
    if head == "*" and isinstance(value, list):
        items = [_apply(item, rest, (*path, index), visit) for index, item in enumerate(value)]
        return [item for item in items if item is not REMOVE_LINK]
    if isinstance(value, dict) and head in value:
        replaced = _apply(value[head], rest, (*path, head), visit)
        if replaced is value[head]:
            return value
        if replaced is REMOVE_LINK:
            return {name: child for name, child in value.items() if name != head}
        return {**value, head: replaced}
    return value


def map_link_settings(settings: Settings, pointers: Iterable[str], visit: Visit) -> Settings:
    """`settings` with each setting `pointers` name replaced by what `visit(value, concrete_pointer)` answers for it.

    `REMOVE_LINK` takes it out. A setting the node does not have is not visited, and one `visit` leaves alone keeps
    its identity: nothing is mutated.
    """
    mapped: Any = settings
    for pointer in pointers:
        mapped = _apply(mapped, parse_pointer(pointer), (), visit)
    return mapped
