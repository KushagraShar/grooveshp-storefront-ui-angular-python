"""The props a section component receives for a parsed node."""

from collections import Counter, defaultdict
from typing import Any

from app.builder.definitions import Registry
from app.builder.nodes import Node, block_type_of, definition_of
from app.builder.static_parts import static_child_id


def section_props(node: Node, node_id: str, registry: Registry) -> dict[str, Any]:
    """The node's settings, its static parts by their slot, and its other children as the lists its block names.

    That is one list per child type (`child_list`), or one of `{type, part}` for children of any type (`item_list`), in
    order. Every child carries its own `nodeId`, which the renderer marks it with on the editor's preview. A disabled
    child is left out, and a block with no children has no list at all. The node must come from `parse_document`.
    """
    definition = definition_of(node, registry)
    if definition is None:
        return dict(node["settings"])
    blocks = node.get("blocks", {})

    def props_of(child_id: str) -> dict[str, Any]:
        return {**section_props(blocks[child_id], child_id, registry), "nodeId": child_id}

    part_ids = {slot: static_child_id(node_id, slot) for slot in definition.static}
    parts = {
        slot: props_of(part_id)
        for slot, part_id in part_ids.items()
        if part_id in blocks and not blocks[part_id].get("disabled")
    }
    items: list[dict[str, Any]] = []
    lists: defaultdict[str, list[dict[str, Any]]] = defaultdict(list)
    places: Counter[str] = Counter()
    for child_id in node.get("blockOrder", []):
        child = blocks.get(child_id)
        if child is None or child_id in part_ids.values():
            continue
        block_type = block_type_of(child)
        if definition.item_list:
            if not child.get("disabled"):
                items.append({"type": block_type, "part": props_of(child_id)})
            # A hidden one of an item list has no list of its own type either.
            continue
        name = definition.child_list.get(block_type)
        if name is None:
            continue
        place = places[name]
        places[name] += 1
        if not child.get("disabled"):
            lists[name].append({**props_of(child_id), **({"place": place} if definition.child_places else {})})
    return {
        **node["settings"],
        **lists,
        **({definition.item_list: items} if definition.item_list and items else {}),
        **parts,
    }
