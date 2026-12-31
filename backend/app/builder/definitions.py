"""The blocks of this build: every `*.block.ts` of the original, as the export wrote them."""

from collections.abc import Mapping
from dataclasses import dataclass
from functools import cache
from typing import Any, Literal

from app.builder.settings_schema import ParseResult, Schema, parse_settings
from app.shared.data_files import load_data

type BlockKind = Literal["section", "block"]
type DataDeclaration = Mapping[str, Any]
"""`{field: 'ref', kind, onMissing}` or `{field: 'query', source, onEmpty, maxLimit}`."""

type UpgradeStep = Mapping[str, Any]
type Registry = Mapping[str, "BlockDefinition"]


@dataclass(frozen=True, slots=True, kw_only=True)
class BlockDefinition:
    """What a block is: the type and version its nodes name, what may stand in it, and which settings mean something."""

    type: str
    version: int
    kinds: tuple[BlockKind, ...]
    schema: Schema
    # The block types a merchant may put inside, and how many levels may nest below.
    allowed: frozenset[str]
    max_depth: int | None
    # Slot -> block type of the parts every node of this block has.
    static: Mapping[str, str]
    # Child type -> the prop its section receives them as; `item_list` is the one prop for children of any type.
    child_list: Mapping[str, str]
    child_places: bool
    item_list: str | None
    # JSON pointers of the settings that hold a link, an action, an icon; and the data settings with their declaration.
    link_refs: tuple[str, ...]
    actions: tuple[str, ...]
    icons: tuple[str, ...]
    data: Mapping[str, DataDeclaration]
    # The store feature without which the block is not drawn.
    feature: str | None
    # From version n to n + 1, by n.
    upgrade: Mapping[int, tuple[UpgradeStep, ...]]
    # The settings of the preset the editor inserts.
    default_settings: Mapping[str, Any]

    def parse(self, settings: Any) -> ParseResult:
        return parse_settings(self.schema, settings)


def _definition(block: Mapping[str, Any]) -> BlockDefinition:
    return BlockDefinition(
        type=block["type"],
        version=block["version"],
        kinds=tuple(block["kinds"]),
        schema=block["schema"],
        allowed=frozenset(block["children"]["allowed"]),
        max_depth=block["children"].get("maxDepth"),
        static=block["static"],
        child_list=block["childList"],
        child_places=block.get("childPlaces", False),
        item_list=block.get("itemList"),
        link_refs=tuple(block["linkRefs"]),
        actions=tuple(block["actions"]),
        icons=tuple(block["icons"]),
        data=block["data"],
        feature=block.get("feature"),
        upgrade={int(version): tuple(steps) for version, steps in block.get("upgrade", {}).items()},
        default_settings=block.get("defaultSettings", {}),
    )


@dataclass(frozen=True, slots=True)
class BuilderDefinitions:
    blocks: Registry
    # The schema of a document kind's own settings; a kind that is not here has none.
    roots: Mapping[str, Schema]
    # The schema of a list's descriptor, by its source.
    descriptors: Mapping[str, Schema]
    # What each element of the design system needs to show something.
    elements: Mapping[str, Mapping[str, Any]]


@cache
def builder_definitions() -> BuilderDefinitions:
    data = load_data("block_definitions.json")
    return BuilderDefinitions(
        blocks={block["type"]: _definition(block) for block in data["blocks"]},
        roots=data["roots"],
        descriptors=data["descriptors"],
        elements=data["elements"],
    )


def builder_blocks() -> Registry:
    """The one registry documents are read against."""
    return builder_definitions().blocks
