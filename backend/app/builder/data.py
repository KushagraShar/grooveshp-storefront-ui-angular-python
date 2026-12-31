"""The pure half of the data resolver: which data settings a document has, what reading them takes, and the document
with them replaced by what was read. The reads themselves are `data_loaders.py`'s.

A data setting stores an id or a descriptor and the component receives the record or the list under the same name, so
the stored value never reaches a component and a resolved one is never stored.
"""

import json
from collections.abc import Callable, Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass, field
from functools import partial
from typing import Any, Final, Literal

from app.builder.definitions import DataDeclaration, Registry
from app.builder.nodes import Document, Node, definition_of
from app.builder.pointers import format_pointer, parse_pointer
from app.shared.constants.builder import DATA_FEATURES

type Failed = Literal["failed"]
"""Marks a read that raised: its settings resolve to `failed`, never to an absence."""

FAILED: Final[Failed] = "failed"

# The records a page can resolve by id, which are also the sources of the lists but media.
DATA_RECORD_KINDS: Final = ("product", "blogPost", "category", "blogCategory", "media", "promotion")
assert set(DATA_RECORD_KINDS) == set(DATA_FEATURES)


@dataclass(frozen=True, slots=True)
class DataSite:
    """A data setting of a document: where it is, what it declares, and what is stored there."""

    # The section id, then the block ids down to the node that holds the setting.
    node_path: tuple[str, ...]
    # Where in the node's settings, with list positions (`/slides/2/product`).
    pointer: str
    declaration: DataDeclaration
    value: Any


@dataclass(frozen=True, slots=True)
class QueryDemand:
    """A list to read, once however many settings ask for it. `key` is its canonical form."""

    source: str
    descriptor: Any
    key: str


@dataclass(frozen=True, slots=True)
class DataPlan:
    """Everything a page reads: the ids of each kind (one read per kind) and each distinct list."""

    ids: Mapping[str, list[int]]
    queries: Mapping[str, QueryDemand]


@dataclass(frozen=True, slots=True)
class QueryAnswer:
    """What a list answers: the items it shows, and how many match in all."""

    items: list[Any]
    total: int


@dataclass(frozen=True, slots=True)
class DataResolution:
    """What the reads answered."""

    records: Mapping[str, Mapping[int, Any] | Failed]
    queries: Mapping[str, QueryAnswer | Failed]


@dataclass(frozen=True, slots=True)
class DataIssue:
    """A data setting that has nothing to show: `missing`, `empty` or `failed`."""

    node_path: tuple[str, ...]
    pointer: str
    declaration: DataDeclaration
    status: str


def _is_id(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _picked_ids(value: Any) -> list[int] | None:
    """The ids of a hand-picked list, in the merchant's order; `None` for a list described by a rule."""
    if not isinstance(value, dict) or value.get("mode") != "picked" or not isinstance(value.get("ids"), list):
        return None
    return list(dict.fromkeys(filter(_is_id, value["ids"])))


def _canonical(value: Any) -> Any:
    """Keys sorted, and a list of ids a set (sorted, each once), so equal descriptors give equal text."""
    if isinstance(value, list):
        items = [_canonical(item) for item in value]
        return sorted(set(items)) if all(map(_is_id, items)) else items
    if isinstance(value, dict):
        return {name: _canonical(value[name]) for name in sorted(value)}
    return value


def canonical_query(source: str, descriptor: Any) -> str:
    """The key of a list to read. Two settings that ask for the same list share one read."""
    text = json.dumps(_canonical(descriptor), ensure_ascii=False, separators=(",", ":"))
    return f"{source}:{text}"


def _expand(value: Any, segments: Sequence[str], path: tuple[str | int, ...] = ()) -> Iterator[tuple[str, Any]]:
    """`(concrete pointer, value)` for every place `segments` reaches, a `*` standing for each entry of a list."""
    if not segments:
        yield format_pointer(path), value
        return
    head, *rest = segments
    if head == "*" and isinstance(value, list):
        for index, item in enumerate(value):
            yield from _expand(item, rest, (*path, index))
    elif isinstance(value, dict) and head in value:
        yield from _expand(value[head], rest, (*path, head))


def _drawn_nodes(node: Node, path: tuple[str, ...]) -> Iterator[tuple[tuple[str, ...], Node]]:
    """A node and what is under it, as a page draws them: a disabled one and everything under it is not read."""
    if node.get("disabled"):
        return
    yield path, node
    for child_id, child in node.get("blocks", {}).items():
        yield from _drawn_nodes(child, (*path, child_id))


def data_sites(document: Document, registry: Registry) -> list[DataSite]:
    """Every data setting the page draws, with its value."""
    return [
        DataSite(path, concrete, declaration, value)
        for section_id in document["order"]
        if section_id in document["sections"]
        for path, node in _drawn_nodes(document["sections"][section_id], (section_id,))
        if (definition := definition_of(node, registry)) is not None
        for pointer, declaration in definition.data.items()
        for concrete, value in _expand(node["settings"], parse_pointer(pointer))
    ]


def plan_data(sites: Iterable[DataSite]) -> DataPlan:
    """What reading the sites takes: every id of a kind in ONE set, and each distinct list once.

    A hand-picked list is read by its ids, with the settings that name one record of the kind.
    """
    ids: dict[str, set[int]] = {kind: set() for kind in DATA_RECORD_KINDS}
    queries: dict[str, QueryDemand] = {}
    for site in sites:
        if site.declaration["field"] == "ref":
            if _is_id(site.value):
                ids[site.declaration["kind"]].add(site.value)
            continue
        source = site.declaration["source"]
        picked = _picked_ids(site.value)
        if picked:
            ids[source].update(picked)
        elif picked is None:
            key = canonical_query(source, site.value)
            queries[key] = QueryDemand(source, site.value, key)
    return DataPlan({kind: sorted(wanted) for kind, wanted in ids.items()}, queries)


def _resolve_ref(kind: str, record_id: Any, resolution: DataResolution) -> dict[str, Any]:
    """The record of a `ref` setting, or why there is none: `missing` is one the store no longer serves."""
    records = resolution.records[kind]
    if not _is_id(record_id) or records == FAILED:
        return {"status": FAILED}
    return {"status": "ok", "value": records[record_id]} if record_id in records else {"status": "missing"}


def _resolve_query(source: str, descriptor: Any, resolution: DataResolution) -> dict[str, Any]:
    """What a `query` setting lists now, how many there are in all, and the descriptor itself."""
    picked = _picked_ids(descriptor)
    answer: QueryAnswer | Failed
    if picked is None:
        answer = resolution.queries.get(canonical_query(source, descriptor), FAILED)
    elif (records := resolution.records[source]) == FAILED:
        answer = FAILED
    else:
        items = [records[record_id] for record_id in picked if record_id in records]
        answer = QueryAnswer(items, len(items))
    if not isinstance(answer, QueryAnswer):
        return {"status": FAILED, "items": [], "total": 0, "descriptor": descriptor}
    status = "ok" if answer.items else "empty"
    return {"status": status, "items": answer.items, "total": answer.total, "descriptor": descriptor}


class _HideError(Exception):
    """The node (or the list entry) that holds a setting with nothing to show goes with it."""


def _replace_at(
    value: Any, segments: Sequence[str], path: tuple[str | int, ...], replace: Callable[[Any, str], Any]
) -> Any:
    """`value` with the setting at `segments` replaced. `_HideError` takes out the entry of the nearest list."""
    if not segments:
        return replace(value, format_pointer(path))
    head, *rest = segments
    if head == "*" and isinstance(value, list):
        items: list[Any] = []
        for index, item in enumerate(value):
            try:
                items.append(_replace_at(item, rest, (*path, index), replace))
            except _HideError:
                continue
        return items
    if isinstance(value, dict) and head in value:
        return {**value, head: _replace_at(value[head], rest, (*path, head), replace)}
    return value


@dataclass(frozen=True, slots=True)
class _DataApplier:
    registry: Registry
    resolution: DataResolution
    keep_hidden: bool
    issues: list[DataIssue] = field(default_factory=list)

    def nodes(self, nodes: Mapping[str, Node], path: tuple[str, ...]) -> dict[str, Node]:
        """The nodes with their data, without those that go. A disabled one is not drawn and was not read."""
        applied: dict[str, Node] = {}
        for node_id, node in nodes.items():
            if node.get("disabled"):
                applied[node_id] = node
                continue
            try:
                applied[node_id] = self._node(node, (*path, node_id))
            except _HideError:
                continue
        return applied

    def _node(self, node: Node, path: tuple[str, ...]) -> Node:
        definition = definition_of(node, self.registry)
        settings: Any = node["settings"]
        for pointer, declaration in definition.data.items() if definition else ():
            resolve = partial(self._resolved, declaration, path)
            settings = _replace_at(settings, parse_pointer(pointer), (), resolve)
        applied: Node = {**node, "settings": settings}
        if "blocks" in node:
            applied["blocks"] = self.nodes(node["blocks"], path)
            applied["blockOrder"] = [child for child in node.get("blockOrder", []) if child in applied["blocks"]]
        return applied

    def _resolved(self, declaration: DataDeclaration, path: tuple[str, ...], value: Any, pointer: str) -> Any:
        is_ref = declaration["field"] == "ref"
        if is_ref:
            resolved = _resolve_ref(declaration["kind"], value, self.resolution)
        else:
            resolved = _resolve_query(declaration["source"], value, self.resolution)
        status = resolved["status"]
        if status == "ok":
            return resolved
        self.issues.append(DataIssue(path, pointer, declaration, status))
        policy = declaration["onMissing" if is_ref else "onEmpty"]
        # A read that failed is never an absence: the node stays, and the component draws nothing for it.
        if status != FAILED and policy == "hide" and not self.keep_hidden:
            raise _HideError
        return resolved


def apply_data(
    document: Document, registry: Registry, resolution: DataResolution, *, keep_hidden: bool = False
) -> tuple[Document, list[DataIssue]]:
    """The document with every data setting replaced by what was read for it, and each that has nothing to show.

    A setting declared `hide` takes out the node that holds it (the entry, when it sits in a list of the node's
    settings) unless `keep_hidden`: the editor's canvas keeps the node, so the merchant sees why it is empty.
    """
    applier = _DataApplier(registry, resolution, keep_hidden)
    sections = applier.nodes(document["sections"], ())
    order = [section_id for section_id in document["order"] if section_id in sections]
    return {**document, "sections": sections, "order": order}, applier.issues
