"""What a section's button does besides following a link, and when the store or the page does not offer it."""

from collections.abc import Callable, Sequence
from typing import Any

from app.builder.definitions import Registry
from app.builder.document import FeatureOn
from app.builder.nodes import Document, Node, Settings, definition_of
from app.builder.pointers import parse_pointer
from app.shared.constants.builder import BUILDER_ACTION_FEATURES
from app.shared.utils.static_layout_routes import layout_refuses_actions

type Offered = Callable[[str], bool]


def action_available(kind: str, feature_on: FeatureOn) -> bool:
    """Whether a store with these features can offer the action."""
    return all(feature_on(feature) for feature in BUILDER_ACTION_FEATURES[kind])


def page_takes_action(name: str | None, kind: str) -> bool:
    """Whether a button of the page `name` may do it: any page but a template that refuses it."""
    return name is None or kind not in layout_refuses_actions(name)


def _without_target(settings: Settings, segments: Sequence[str], offered: Offered) -> Settings:
    """`settings` with the action at `segments` left without what it acts on, unless it is `offered`."""
    head, *rest = segments
    value: Any = settings.get(head)
    if not isinstance(value, dict):
        return settings
    if rest:
        return {**settings, head: _without_target(value, rest, offered)}
    kind = value.get("kind")
    if kind in BUILDER_ACTION_FEATURES and offered(kind):
        return settings
    return {**settings, head: {"kind": kind}}


def without_refused_actions(document: Document, registry: Registry, offered: Offered) -> Document:
    """The document with every action that is not `offered` left without its target.

    It runs before the page's data is read: with nothing named there is nothing to ask Django for, which refuses a
    switched-off feature's records. The action itself stays, so its button draws nothing instead of falling back to
    the link its section gives an empty one.
    """

    def mapped(node: Node) -> Node:
        definition = definition_of(node, registry)
        settings = node["settings"]
        for pointer in definition.actions if definition else ():
            settings = _without_target(settings, parse_pointer(pointer), offered)
        changed: Node = {**node, "settings": settings}
        if "blocks" in node:
            changed["blocks"] = {child_id: mapped(child) for child_id, child in node["blocks"].items()}
        return changed

    return {**document, "sections": {node_id: mapped(node) for node_id, node in document["sections"].items()}}
