"""The links of a document: the records they name, and the addresses they stand for."""

from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, Final

from app.builder.definitions import Registry
from app.builder.link_settings import REMOVE_LINK, map_link_settings
from app.builder.nodes import Document, Node, definition_of
from app.shared.utils.entity_paths import (
    blog_category_path,
    blog_post_path,
    category_path,
    content_page_path,
    page_path,
    product_path,
)
from app.shared.utils.gated_routes import is_feature_path_blocked

type LinkRef = Mapping[str, Any]
"""A record a link points at: `{kind, id}`, the id a number, or a page type or slug for a page or a content page."""

# The address of a record named by id, which needs its current slug.
_SLUG_PATHS: Final[dict[str, Callable[[int, str], str]]] = {
    "product": product_path,
    "category": category_path,
    "blogPost": blog_post_path,
    "blogCategory": blog_category_path,
}


@dataclass(frozen=True, slots=True)
class LinkTargets:
    """What a document's links lead to now."""

    # Slugs by record kind and id.
    slugs: Mapping[str, Mapping[int, str]] = field(default_factory=dict)
    pages: frozenset[str] = frozenset()
    content_pages: frozenset[str] = frozenset()
    # The paths a switched-off store feature takes away.
    blocked: frozenset[str] = frozenset()


def _all_nodes(nodes: Iterable[Node]) -> Iterable[Node]:
    for node in nodes:
        yield node
        yield from _all_nodes(node.get("blocks", {}).values())


def collect_link_refs(document: Document, registry: Registry) -> list[LinkRef]:
    """The records a document's links name, each once, in the order they are first met."""
    found: dict[tuple[str, Any], LinkRef] = {}

    def collect(link: Any, _pointer: str) -> Any:
        if isinstance(link, dict) and isinstance(link.get("ref"), dict):
            ref = link["ref"]
            found[ref["kind"], ref["id"]] = ref
        return link

    for node in _all_nodes(document["sections"].values()):
        definition = definition_of(node, registry)
        if definition is not None:
            map_link_settings(node["settings"], definition.link_refs, collect)
    return list(found.values())


def _record_path(ref: LinkRef, targets: LinkTargets) -> str | None:
    """A record's current address, or `None` for one that is gone or not published."""
    kind, record = ref["kind"], ref["id"]
    if kind == "page":
        return page_path(record) if record in targets.pages else None
    if kind == "contentPage":
        return content_page_path(record) if record in targets.content_pages else None
    slug = targets.slugs.get(kind, {}).get(record)
    return None if slug is None else _SLUG_PATHS[kind](record, slug)


def _address(link: Any, targets: LinkTargets) -> Any:
    if not isinstance(link, dict):
        return REMOVE_LINK
    if "href" in link:
        # Someone else's page: no feature of this store gates it.
        return link["href"]
    path = link["route"] if "route" in link else _record_path(link["ref"], targets) if "ref" in link else None
    return REMOVE_LINK if path is None or is_feature_path_blocked(path, targets.blocked) else path


def resolve_links(document: Document, targets: LinkTargets, registry: Registry) -> Document:
    """The document with every link setting turned into the path (or URL) it stands for.

    A link to something gone, or to a page a switched-off store feature takes away, is taken out, so its component
    draws no call to action rather than one that leads nowhere.
    """

    def with_addresses(node: Node) -> Node:
        definition = definition_of(node, registry)
        mapped: Node = {**node}
        if definition is not None:
            mapped["settings"] = map_link_settings(
                node["settings"], definition.link_refs, lambda link, _: _address(link, targets)
            )
        if "blocks" in node:
            mapped["blocks"] = {child_id: with_addresses(child) for child_id, child in node["blocks"].items()}
        return mapped

    return {**document, "sections": {node_id: with_addresses(node) for node_id, node in document["sections"].items()}}
