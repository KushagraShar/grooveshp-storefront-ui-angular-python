"""Brings a node written for an older version of its block up to the current one."""

from copy import deepcopy
from typing import Literal, cast

from app.builder.definitions import BlockDefinition
from app.builder.nodes import Node, NodeBody, parse_versioned_type
from app.builder.upgrade_steps import run_upgrade_steps

# Not `<type>@<version>`; another block's; written by a newer build than this one; older than any step reaches.
type UpgradeFailure = Literal["malformed_type", "type_mismatch", "newer_version", "no_upgrade_path"]


class BlockUpgradeError(Exception):
    def __init__(self, code: UpgradeFailure, message: str) -> None:
        super().__init__(message)
        self.code = code


def upgrade_node(node: Node, definition: BlockDefinition, node_id: str) -> Node:
    """`node` at its block's current version; the node itself when it is there already.

    `node_id` is the node's own, from which a step derives its static parts' ids. The node is never touched. Raises
    `BlockUpgradeError` for one it cannot bring up: the caller decides what that means for the page.
    """
    current = f"{definition.type}@{definition.version}"
    written = parse_versioned_type(node["type"])
    if written is None:
        raise BlockUpgradeError("malformed_type", f'"{node["type"]}" is not <type>@<version>')
    block_type, version = written
    if block_type != definition.type:
        raise BlockUpgradeError("type_mismatch", f'"{node["type"]}" is not a {definition.type}')
    if version > definition.version:
        raise BlockUpgradeError("newer_version", f"{node['type']} is newer than {current}")
    if version == definition.version:
        return node

    body = cast(NodeBody, deepcopy({name: value for name, value in node.items() if name != "type"}))
    for step_from in range(version, definition.version):
        steps = definition.upgrade.get(step_from)
        if steps is None:
            raise BlockUpgradeError("no_upgrade_path", f"no upgrade from {definition.type}@{step_from}")
        body = run_upgrade_steps(body, steps, node_id)
    return cast(Node, {"type": current, **body})
