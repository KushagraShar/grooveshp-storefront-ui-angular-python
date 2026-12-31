"""The store's menus, read from its section group documents."""

from collections.abc import Mapping
from typing import Any, Final

from app.builder.definitions import Registry
from app.builder.nodes import Document, block_type_of
from app.builder.props import section_props
from app.shared.utils.translations import has_visible_word

type NavigationItems = dict[str, Any]
"""`{header?, mobile?, footer?, nodes?, headerSettings?, footerSettings?, ...}`, what the chrome reads."""

_MENU_SLOTS: Final = {"header_menu": "header", "mobile_menu": "mobile", "footer_menu": "footer"}


def _visible_link(props: Mapping[str, Any]) -> dict[str, Any] | None:
    """A link as the chrome renders it: an external address is `href`, a path of the store `to`.

    `None` when it must be hidden: one that leads nowhere is an advertised 404, and one whose label shows no word in
    this language is a link nobody can read.
    """
    target = props.get("to")
    if target is None or not has_visible_word(props["label"]):
        return None
    link = {"nodeId": props["nodeId"], "label": props["label"]}
    link["href" if target.startswith("https://") else "to"] = target
    if props.get("icon"):
        link["icon"] = props["icon"]
    return link


def _visible_links(links: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [link for props in links if (link := _visible_link(props)) is not None]


def _footer_columns(columns: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The footer's columns. One left with no visible link goes with them: a bare heading is noise."""
    drawn: list[dict[str, Any]] = []
    for place, props in enumerate(columns):
        children = _visible_links(props.get("children", []))
        if not children:
            continue
        column = {"nodeId": props["nodeId"], "label": props["label"]}
        if props.get("showsMerchantIdentity"):
            column["showsMerchantIdentity"] = True
        if place != len(drawn):
            # Where it stands among all the columns of the document, for the editor.
            column["place"] = place
        drawn.append({**column, "children": children})
    return drawn


def navigation_items(document: Document, registry: Registry) -> NavigationItems:
    """The menus of a parsed group document whose links are resolved, each with its node's id for the editor.

    What the store leaves out of its header and its footer, or chooses for them, comes along (`headerSettings`,
    `footerSettings`). A disabled menu is not there.
    """
    items: NavigationItems = {}
    for node_id in document["order"]:
        node = document["sections"][node_id]
        slot = _MENU_SLOTS.get(block_type_of(node))
        if slot is None or node.get("disabled"):
            continue
        props = section_props(node, node_id, registry)
        items["nodes"] = {**items.get("nodes", {}), slot: node_id}
        if slot != "mobile" and node["settings"]:
            items[f"{slot}Settings"] = node["settings"]
        if slot == "footer":
            items[slot] = _footer_columns(props.get("columns", []))
        else:
            items[slot] = _visible_links(props.get("links", []))
    return items
