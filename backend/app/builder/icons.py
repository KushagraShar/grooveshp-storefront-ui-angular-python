"""The icons of a document: which names there are, and the drawings a page brings along."""

from collections.abc import Mapping
from functools import lru_cache
from typing import Any, Final, TypedDict

from app.builder.definitions import BlockDefinition, Registry
from app.builder.link_settings import REMOVE_LINK, map_link_settings
from app.builder.nodes import Document, Node, definition_of
from app.core.log import log
from app.shared.data_files import load_data

# The icon set the builder offers whole: the interface's own.
_ICON_SET: Final = "lucide"
_PREFIX: Final = f"i-{_ICON_SET}-"


class IconDrawing(TypedDict):
    body: str
    width: int
    height: int


type IconDrawings = dict[str, IconDrawing]
"""Drawings by `<set>:<name>`."""


@lru_cache(maxsize=1)
def _icon_data() -> Mapping[str, Any]:
    return load_data("lucide_icons.json")


def builder_icon_of(name: str) -> str | None:
    """The entry of the stores' most used icons for a name as a store saved it, or `None`.

    The app holds the drawing of each of these. `i-<set>:<name>` is the spelling the free-text field took before the
    list, which the icon component reads alike.
    """
    bundled: list[str] = _icon_data()["bundled"]
    return next((spelling for spelling in (name, name.replace(":", "-", 1)) if spelling in bundled), None)


def _drawing_of(icon: str) -> IconDrawing | None:
    """The drawing of an icon of the builder's own set. An older name draws the icon that took its place."""
    data = _icon_data()
    name = icon.removeprefix(_PREFIX)
    drawn = data["icons"].get(data["aliases"].get(name, name))
    if not icon.startswith(_PREFIX) or drawn is None:
        return None
    return {
        "body": drawn["body"],
        "width": drawn.get("width", data["width"]),
        "height": drawn.get("height", data["height"]),
    }


def _preset_icons(definition: BlockDefinition) -> dict[str, Any]:
    """The icons a block's own preset gives it, by setting."""
    return {name: value for name, value in definition.default_settings.items() if f"/{name}" in definition.icons}


def resolve_icons(document: Document, registry: Registry) -> tuple[Document, IconDrawings]:
    """The document with its icons ready to draw, and the drawings its page brings along.

    Those are every icon but the ones the app has. A name no set has is taken out of its node, with a warning, so no
    browser asks for a drawing that does not exist; a block whose schema then refuses it gets the icon of its own
    preset. It reads settings as they are stored, so it runs before a page's data and links are resolved.
    """
    drawings: IconDrawings = {}

    def drawable(icon: Any, pointer: str, node_id: str) -> Any:
        if not isinstance(icon, str) or builder_icon_of(icon):
            return icon
        drawing = _drawing_of(icon)
        if drawing is None:
            log.warn("builder", "unknown icon", node=node_id, setting=pointer, icon=icon)
            return REMOVE_LINK
        drawings[f"{_ICON_SET}:{icon.removeprefix(_PREFIX)}"] = drawing
        return icon

    def with_icons(node_id: str, node: Node) -> Node:
        definition = definition_of(node, registry)
        if node.get("disabled"):
            return node
        settings = node["settings"]
        if definition is not None:
            settings = map_link_settings(settings, definition.icons, lambda icon, at: drawable(icon, at, node_id))
            if settings is not node["settings"] and not definition.parse(settings).success:
                settings = {**_preset_icons(definition), **settings}
        mapped: Node = {**node, "settings": settings}
        if "blocks" in node:
            mapped["blocks"] = {child_id: with_icons(child_id, child) for child_id, child in node["blocks"].items()}
        return mapped

    sections = {node_id: with_icons(node_id, node) for node_id, node in document["sections"].items()}
    return {**document, "sections": sections}, drawings
