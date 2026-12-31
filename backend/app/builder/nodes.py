"""The shapes of a builder document, as Django stores them, and what every step over one needs."""

from typing import Any, NotRequired, TypedDict

from app.builder.definitions import BlockDefinition, Registry
from app.shared.constants.builder import VERSIONED_BLOCK_TYPE_PATTERN

type Settings = dict[str, Any]


class NodeBody(TypedDict):
    """A node without its type: what an upgrade reads and returns."""

    disabled: NotRequired[bool]
    settings: Settings
    # The children by id, and their order.
    blocks: NotRequired[dict[str, "Node"]]
    blockOrder: NotRequired[list[str]]


class Node(NodeBody):
    """A section of a page, or a block inside one. `type` is `<block type>@<version>`."""

    type: str


class Document(TypedDict):
    """One page, template or section group: its own settings (a page's SEO), the sections by id, and their order."""

    settings: NotRequired[Settings]
    sections: dict[str, Node]
    order: list[str]


def parse_versioned_type(written: str) -> tuple[str, int] | None:
    """A node's `type` split into the block type and its version, or `None` for a malformed one."""
    match = VERSIONED_BLOCK_TYPE_PATTERN.fullmatch(written)
    return (match[1], int(match[2])) if match else None


def block_type_of(node: Node) -> str:
    """The block type of a node, `''` for a malformed one."""
    return (parse_versioned_type(node["type"]) or ("", 0))[0]


def definition_of(node: Node, registry: Registry) -> BlockDefinition | None:
    return registry.get(block_type_of(node))
