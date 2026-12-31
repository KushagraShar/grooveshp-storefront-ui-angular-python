"""What the section groups drawn on every page (`group:header`, `group:footer`) always hold.

A group's anchor is its working part, by block type, as a page has one: the header's holds the ways through the store,
the footer's what the law and the shopper need on every page. The storefront draws it once, whatever the store saved.
Around it a store may put sections of its own, of the types the group accepts.
"""

from typing import Final

_GROUP_ANCHORS: Final = {"header": "header_menu", "footer": "footer_menu"}

ANCHORED_GROUPS: Final = tuple(_GROUP_ANCHORS)

_ACCEPTED_SECTIONS: Final = ("free_section",)


def group_anchor(group: str) -> str | None:
    """The working part of a section group, or `None` for one without."""
    return _GROUP_ANCHORS.get(group)


def group_accepts(group: str) -> tuple[str, ...]:
    """The sections a group takes though their blocks do not name it."""
    return _ACCEPTED_SECTIONS if group in _GROUP_ANCHORS else ()
