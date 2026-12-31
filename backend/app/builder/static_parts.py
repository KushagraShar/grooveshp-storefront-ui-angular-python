"""The ids of a node's static parts: derived, never chosen.

An upgrade that makes the part, the editor and Django all reach the same id, so its translations stay keyed to it and
an upgrade on read draws the same markup on the server and in the browser.
"""

from typing import Final

from app.builder.definitions import BlockDefinition
from app.shared.constants.builder import BUILDER_NODE_ID_MAX_LENGTH

# The slot of the button of an element that opens at a press.
TRIGGER_SLOT: Final = "trigger"

_FNV_OFFSET: Final = 0xCBF29CE484222325
_FNV_PRIME: Final = 0x100000001B3


def _fnv1a64(text: str) -> str:
    """FNV-1a, 64 bits, over the id's characters (an id is ASCII), as 16 hex digits."""
    value = _FNV_OFFSET
    for character in text:
        value = ((value ^ ord(character)) * _FNV_PRIME) & 0xFFFFFFFFFFFFFFFF
    return f"{value:016x}"


def static_child_id(parent_id: str, slot: str) -> str:
    """`<parent_id>-<slot>` while that fits a node id, else a hash of the parent's id in its place.

    The two forms never meet: a plain id holds a `-` and a hashed one none.
    """
    plain = f"{parent_id}-{slot}"
    return plain if len(plain) <= BUILDER_NODE_ID_MAX_LENGTH else f"{_fnv1a64(parent_id)}_{slot}"


def static_slot_of(parent: BlockDefinition, parent_id: str, child_id: str) -> str | None:
    """The slot of `parent` whose static part `child_id` is, or `None` for a child the merchant added."""
    return next((slot for slot in parent.static if static_child_id(parent_id, slot) == child_id), None)
