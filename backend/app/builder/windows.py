"""The windows of a page (a modal, a slideover): which have something to show, and the buttons that open them."""

from collections.abc import Mapping, Sequence
from functools import lru_cache
from typing import Any, Final, Literal

from app.builder.definitions import Registry, builder_definitions
from app.builder.nodes import Document, Node, Settings, block_type_of, definition_of
from app.builder.pointers import parse_pointer
from app.builder.static_parts import TRIGGER_SLOT, static_child_id
from app.builder.window_content import Opens, windows_with_content
from app.shared.constants.builder import BUILDER_ACTION_TARGETS, BUILDER_WINDOW_TYPES
from app.shared.utils.translations import has_visible_content

type Needs = Sequence[str] | Literal["always"]
"""The settings of which an element needs one to show something; `always`: it shows something by itself."""

# What the platform's own elements are drawn from, but prose and a form. The store fills the last five, so only the
# page knows whether there is something: a menu, posts, a second language.
_OWN_NEEDS: Final[dict[str, Needs]] = {
    "image": ("image", "mobileImage"),
    "blog_posts": "always",
    "language_select": "always",
    "page_contents": "always",
    "search": "always",
    "store_menu": "always",
}


@lru_cache(maxsize=1)
def _needs() -> Mapping[str, Needs]:
    """What each element, and each item of one, needs to show something."""
    elements = builder_definitions().elements
    items = {
        name: item["needs"] for element in elements.values() for name, item in (element.get("items") or {}).items()
    }
    return {**{name: element["needs"] for name, element in elements.items()}, **items, **_OWN_NEEDS}


def _shown(node: Node) -> list[tuple[str, Node]]:
    """The node's children a visitor may see, in order."""
    blocks = node.get("blocks", {})
    return [
        (child_id, blocks[child_id])
        for child_id in node.get("blockOrder", [])
        if child_id in blocks and not blocks[child_id].get("disabled")
    ]


def _is_given(value: Any) -> bool:
    """Whether a setting holds something: words, a record that is there, a number, a link."""
    match value:
        case str():
            return value.strip() != ""
        case dict():
            return value.get("status", "ok") == "ok" and any(map(_is_given, value.values()))
        case _:
            # A key that is not there reads as `None`; no setting of a parsed document holds one.
            return value is not None


def _asks(node: Node) -> bool:
    """Whether a field of a form asks something: it has words, and a choice something to choose."""
    element = builder_definitions().elements.get(block_type_of(node), {})
    if element.get("field") is not True or not _is_given(node["settings"].get("label")):
        return False
    return not element.get("items") or any(_is_given(option["settings"].get("label")) for _, option in _shown(node))


def _button_says(settings: Settings, opens: Opens) -> bool:
    """A button alone counts only if it leads somewhere."""
    action = settings.get("action")
    if not isinstance(action, dict):
        return _is_given(settings.get("label")) and _is_given(settings.get("to"))
    if action["kind"] == "openWindow":
        return isinstance(action.get("window"), str) and opens(action["window"])
    target = action.get(BUILDER_ACTION_TARGETS[action["kind"]])
    if action["kind"] == "copyCode" and isinstance(target, dict):
        offer = target.get("value")
        return target.get("status") == "ok" and isinstance(offer, dict) and _is_given(offer.get("code"))
    return _is_given(target)


def _says(node_id: str, node: Node, opens: Opens) -> bool:
    """Whether a node inside a window shows something."""
    block_type = block_type_of(node)
    settings = node["settings"]
    match block_type:
        case "text":
            return has_visible_content(settings.get("content"))
        case "button":
            return _button_says(settings, opens)
        case "form":
            # Its button and its small texts alone draw no form.
            return any(_asks(child) for _, child in _shown(node))
    if block_type in BUILDER_WINDOW_TYPES:
        trigger = node.get("blocks", {}).get(static_child_id(node_id, TRIGGER_SLOT))
        return trigger is not None and not trigger.get("disabled") and opens(node_id)
    needs = _needs().get(block_type, ())
    return (
        needs == "always"
        or any(_is_given(settings.get(name)) for name in needs)
        or any(_says(child_id, child, opens) for child_id, child in _shown(node))
    )


def openable_windows(document: Document) -> set[str]:
    """The visible windows with something to show. A button that opens the window it stands in leads nowhere."""
    windows: dict[str, tuple[Node, tuple[str, ...]]] = {}

    def walk(node_id: str, node: Node, around: tuple[str, ...]) -> None:
        is_window = block_type_of(node) in BUILDER_WINDOW_TYPES
        inside = (*around, node_id) if is_window else around
        if is_window and _is_given(node["settings"].get("title")):
            windows[node_id] = node, inside
        for child_id, child in _shown(node):
            walk(child_id, child, inside)

    for section_id in document["order"]:
        section = document["sections"].get(section_id)
        if section is not None and not section.get("disabled"):
            walk(section_id, section, ())

    def shows(window_id: str, opens: Opens) -> bool:
        node, inside = windows[window_id]
        trigger = static_child_id(window_id, TRIGGER_SLOT)
        return _is_given(node["settings"].get("description")) or any(
            child_id != trigger and _says(child_id, child, lambda target: target not in inside and opens(target))
            for child_id, child in _shown(node)
        )

    return windows_with_content(windows, shows)


def _without_window(settings: Settings, segments: Sequence[str], there: set[str]) -> Settings:
    """`settings` with the action at `segments` left without its window, unless that is among `there`."""
    head, *rest = segments
    value = settings.get(head)
    if not isinstance(value, dict):
        return settings
    if rest:
        return {**settings, head: _without_window(value, rest, there)}
    if not isinstance(value.get("window"), str) or value["window"] in there:
        return settings
    return {**settings, head: {name: kept for name, kept in value.items() if name != "window"}}


def without_lost_windows(document: Document, registry: Registry) -> Document:
    """The document with every button that opens a window left without it when there is none to open.

    The window may be removed, hidden, empty, no window at all, or the one the button stands in, which is open already.
    The action itself stays, so its button draws nothing.
    """
    there = openable_windows(document)

    def walk(node_id: str, node: Node, around: frozenset[str]) -> Node:
        definition = definition_of(node, registry)
        settings = node["settings"]
        for pointer in definition.actions if definition else ():
            settings = _without_window(settings, parse_pointer(pointer), there - around)
        mapped: Node = {**node, "settings": settings}
        if "blocks" in node:
            inside = around | {node_id} if block_type_of(node) in BUILDER_WINDOW_TYPES else around
            mapped["blocks"] = {child_id: walk(child_id, child, inside) for child_id, child in node["blocks"].items()}
        return mapped

    sections = {node_id: walk(node_id, node, frozenset()) for node_id, node in document["sections"].items()}
    return {**document, "sections": sections}
