"""The page's trail (home, then where the page stands) where a section of the page draws it."""

from typing import Final

from app.builder.nodes import Document, Node, block_type_of
from app.shared.utils.page_trail import page_has_trail
from app.shared.utils.static_layout_routes import is_static_layout_page_type

# The element that draws the page's trail.
_TRAIL_TYPE: Final = "page_trail"

# What always shows what it holds. Everything else that may hold an element keeps it back from someone: a window until
# it is opened, a tab until it is picked, a slide until its turn.
_SHOWS_WHAT_IT_HOLDS: Final = frozenset({
    "free_section", "element_slot", "container", "card", "page_section", "page_grid", "page_columns", "page_list",
    "timeline", "timeline_item", "empty",
})  # fmt: skip


def page_takes_trail(name: str | None, design: str | None) -> bool:
    """Whether an element may draw the trail of the page `name`: one that has a trail, or one the store made."""
    return name is not None and (not is_static_layout_page_type(name) or page_has_trail(name, design))


def with_placed_trail(document: Document) -> Document:
    """The document with the one trail its page shows in a section marked (`placed`).

    That is the first that stands where everyone sees it. Any other draws nothing, and with none marked the trail stays
    at the page's top, so a page never loses it to a place that does not show and never has two.
    """
    is_placed = False

    def walk(node: Node) -> Node:
        nonlocal is_placed
        if is_placed or node.get("disabled"):
            return node
        block_type = block_type_of(node)
        if block_type == _TRAIL_TYPE:
            is_placed = True
            return {**node, "settings": {**node["settings"], "placed": True}}
        if block_type not in _SHOWS_WHAT_IT_HOLDS or "blocks" not in node:
            return node
        blocks = walk_all(node["blocks"], node.get("blockOrder", []))
        return {**node, "blocks": blocks} if is_placed else node

    def walk_all(nodes: dict[str, Node], order: list[str]) -> dict[str, Node]:
        return {**nodes, **{node_id: walk(nodes[node_id]) for node_id in order if node_id in nodes}}

    sections = walk_all(document["sections"], document["order"])
    return {**document, "sections": sections} if is_placed else document
