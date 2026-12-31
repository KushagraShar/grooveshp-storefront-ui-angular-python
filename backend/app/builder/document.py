"""A stored document made safe to render."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Final, Literal, cast

from app.builder.definitions import BlockDefinition, BlockKind, Registry, builder_definitions
from app.builder.nodes import Document, Node, Settings, parse_versioned_type
from app.builder.settings_schema import UNDEFINED, Schema, parse_settings
from app.builder.static_parts import static_slot_of
from app.builder.upgrade import BlockUpgradeError, upgrade_node
from app.core.log import log
from app.shared.constants.builder import BUILDER_DOCUMENT_NODE_ID, BUILDER_MAX_NODE_DEPTH, BUILDER_NODE_ID_PATTERN

type DocumentKind = Literal["page", "template", "theme", "group"]
type FeatureOn = Callable[[str], bool]

_STRING: Final[Schema] = {"type": "string"}
_ANYTHING: Final[Schema] = {"type": "unknown"}
_RECORD: Final[Schema] = {"type": "record", "keys": _STRING, "of": _ANYTHING}
_IDS: Final[Schema] = {"type": "array", "of": _STRING}
_DOCUMENT_SHELL: Final[Schema] = {
    "type": "object",
    "shape": {"settings": {**_ANYTHING, "optional": True}, "sections": _RECORD, "order": _IDS},
}
_NODE_SHELL: Final[Schema] = {
    "type": "object",
    "shape": {
        "type": _STRING,
        "disabled": {"type": "boolean", "optional": True},
        "settings": _RECORD,
        "blocks": {**_RECORD, "optional": True},
        "blockOrder": {**_IDS, "optional": True},
    },
}


@dataclass(frozen=True, slots=True)
class NodeSkip:
    """A node left out, and why. `path` is the ids from the root (`hero/slide_2`), empty for the whole document."""

    path: str
    reason: str
    detail: str | None = None


def log_skipped_node(skip: NodeSkip) -> None:
    """One warning per node, so a page that renders without a section says which one and why."""
    log.warn("builder", "node skipped", node=skip.path, reason=skip.reason, detail=skip.detail)


class _SkippedError(Exception):
    """The node in hand cannot be used."""

    def __init__(self, reason: str, detail: str | None = None) -> None:
        super().__init__(reason)
        self.reason = reason
        self.detail = detail


@dataclass(frozen=True, slots=True)
class _Position:
    """Where a node stands: its level (a section is 1), the deepest level its ancestors allow, and its parent."""

    depth: int
    depth_limit: int
    kind: BlockKind
    parent: tuple[str, BlockDefinition] | None = None


@dataclass(frozen=True, slots=True)
class _DocumentParser:
    registry: Registry
    # A block that needs a store feature that is off is left out.
    feature_on: FeatureOn
    on_skip: Callable[[NodeSkip], None]

    def parse(self, raw: Any, kind: DocumentKind) -> Document:
        shell = parse_settings(_DOCUMENT_SHELL, raw)
        if not shell.success:
            self.on_skip(NodeSkip("", "invalid_node", shell.error_text()))
            return {"sections": {}, "order": []}
        sections: dict[str, Node] = {}
        for section_id in dict.fromkeys(shell.value["order"]):
            position = _Position(1, BUILDER_MAX_NODE_DEPTH, "section")
            section = self._node_or_skip(
                shell.value["sections"].get(section_id, UNDEFINED), section_id, section_id, position
            )
            if section is not None:
                sections[section_id] = section
        document: Document = {"sections": sections, "order": list(sections)}
        settings = self._root_settings(shell.value.get("settings", UNDEFINED), builder_definitions().roots.get(kind))
        return document if settings is None else {"settings": settings, **document}

    def _root_settings(self, raw: Any, schema: Schema | None) -> Settings | None:
        """A document's own settings (a page's SEO). What cannot be used is reported, and the page still renders."""
        if raw is UNDEFINED:
            return None
        if schema is None:
            detail = "the document kind has no settings"
        else:
            parsed = parse_settings(schema, raw)
            if parsed.success:
                return cast(Settings, parsed.value)
            detail = parsed.error_text()
        self.on_skip(NodeSkip(BUILDER_DOCUMENT_NODE_ID, "invalid_settings", detail))
        return None

    def _node_or_skip(self, raw: Any, node_id: str, path: str, position: _Position) -> Node | None:
        try:
            return self._node(raw, node_id, path, position)
        except _SkippedError as skipped:
            self.on_skip(NodeSkip(path, skipped.reason, skipped.detail))
            return None

    def _node(self, raw: Any, node_id: str, path: str, position: _Position) -> Node:
        if not BUILDER_NODE_ID_PATTERN.fullmatch(node_id):
            raise _SkippedError("invalid_id")
        shell = parse_settings(_NODE_SHELL, raw)
        if not shell.success:
            raise _SkippedError("invalid_node", shell.error_text())
        definition = self._definition_at(shell.value["type"], node_id, position)
        upgraded = _upgraded(cast(Node, shell.value), definition, node_id)
        settings = definition.parse(upgraded["settings"])
        if not settings.success:
            raise _SkippedError("invalid_settings", settings.error_text())

        node: Node = {"type": upgraded["type"], "settings": settings.value}
        if upgraded.get("disabled"):
            node["disabled"] = True
        blocks = self._children(upgraded, definition, node_id, path, position)
        if blocks:
            node["blocks"] = blocks
            node["blockOrder"] = list(blocks)
        return node

    def _definition_at(self, written: str, node_id: str, position: _Position) -> BlockDefinition:
        """The block a node names, where that block may stand."""
        named = parse_versioned_type(written)
        if named is None:
            raise _SkippedError("malformed_type", written)
        block_type, _ = named
        definition = self.registry.get(block_type)
        if definition is None:
            raise _SkippedError("unknown_type", written)
        if position.kind not in definition.kinds:
            raise _SkippedError("wrong_kind", f"{block_type} is not a {position.kind}")
        if position.parent is not None and not _fits_parent(position.parent, node_id, block_type):
            raise _SkippedError("not_allowed", block_type)
        if definition.feature and not self.feature_on(definition.feature):
            raise _SkippedError("feature_disabled", definition.feature)
        return definition

    def _children(
        self, node: Node, definition: BlockDefinition, node_id: str, path: str, position: _Position
    ) -> dict[str, Node]:
        """What the node's order names of its children, in that order."""
        own_limit = BUILDER_MAX_NODE_DEPTH if definition.max_depth is None else definition.max_depth
        depth_limit = min(position.depth_limit, position.depth + own_limit)
        child_position = _Position(position.depth + 1, depth_limit, "block", (node_id, definition))
        children: dict[str, Node] = {}
        for child_id in dict.fromkeys(node.get("blockOrder", [])):
            child_path = f"{path}/{child_id}"
            if position.depth >= depth_limit:
                self.on_skip(NodeSkip(child_path, "not_allowed", f"nesting stops at level {depth_limit}"))
                continue
            raw = node.get("blocks", {}).get(child_id, UNDEFINED)
            child = self._node_or_skip(raw, child_id, child_path, child_position)
            if child is not None:
                children[child_id] = child
        return children


def _fits_parent(parent: tuple[str, BlockDefinition], child_id: str, block_type: str) -> bool:
    """A static part holds its slot's block, any other child is one the parent allows."""
    parent_id, definition = parent
    slot = static_slot_of(definition, parent_id, child_id)
    return block_type in definition.allowed if slot is None else definition.static[slot] == block_type


def _upgraded(node: Node, definition: BlockDefinition, node_id: str) -> Node:
    try:
        return upgrade_node(node, definition, node_id)
    except BlockUpgradeError as error:
        raise _SkippedError(error.code, str(error)) from error
    except Exception as error:
        # A stored node of a shape no step foresaw: its section is left out, never the page.
        raise _SkippedError("upgrade_failed", str(error)) from error


def parse_document(
    raw: Any,
    kind: DocumentKind,
    registry: Registry,
    *,
    feature_on: FeatureOn,
    on_skip: Callable[[NodeSkip], None] = log_skipped_node,
) -> Document:
    """Every node of a document at its block's current version, checked against the block's schema and rebuilt.

    A key the schema does not know never reaches a component. A node that cannot be used is left out, with its
    children, and reported to `on_skip`: one bad node never takes the page down. What is no document at all comes back
    empty. Only what `order` and each node's `blockOrder` name is kept, in that order.
    """
    return _DocumentParser(registry, feature_on, on_skip).parse(raw, kind)
