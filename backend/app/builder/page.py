"""A page document and the store's menus made ready to render.

The published page, the editor's preview and a share link go through the same functions, so a preview draws what a
release will.
"""

import asyncio
from collections.abc import Mapping, Sequence
from itertools import takewhile
from typing import Any, NotRequired, TypedDict

from app.builder.actions import page_takes_action, without_refused_actions
from app.builder.data_loaders import ReadOptions
from app.builder.data_resolve import resolve_builder_data
from app.builder.definitions import builder_blocks
from app.builder.document import FeatureOn, parse_document
from app.builder.icons import IconDrawings, resolve_icons
from app.builder.links import collect_link_refs, resolve_links
from app.builder.navigation import navigation_items
from app.builder.nodes import Document, Node, Settings, block_type_of
from app.builder.props import section_props
from app.builder.targets import read_link_targets
from app.builder.trail import page_takes_trail, with_placed_trail
from app.builder.windows import without_lost_windows
from app.core.context import RequestContext
from app.core.log import log
from app.core.store_feature import event_store_feature
from app.shared.utils.section_groups import ANCHORED_GROUPS, group_accepts, group_anchor

type EmbeddedVideos = Sequence[Mapping[str, Any]]


class FormSource(TypedDict):
    """The published document a form stands in, for its answer to name."""

    document: str
    version: int


class BuilderSection(TypedDict):
    """A section as its block type and its component's props."""

    id: str
    componentType: str
    props: dict[str, Any]
    embeddedVideos: EmbeddedVideos
    formSource: NotRequired[FormSource]


class BuilderPage(TypedDict):
    settings: NotRequired[Settings]
    # That the data of some section could not be read: no cache keeps the answer.
    readFailed: NotRequired[bool]
    icons: NotRequired[IconDrawings]
    sections: list[BuilderSection]


def store_feature_of(ctx: RequestContext) -> FeatureOn:
    """Whether a store feature is on for the request's store.

    A block that needs one that is off is left out, so turning a feature off never leaves a dead section on a page.
    """
    return lambda feature: event_store_feature(ctx, feature)


def parse_builder_page(feature_on: FeatureOn, raw: Any) -> Document:
    """A page document as Django resolved it for one language, made safe to keep.

    It holds the page's own content: data still stored as ids and descriptors, links as where they go. That is why it
    can be cached for minutes: nothing in it goes stale when a product is renamed or repriced.
    """
    return parse_document(raw, "page", builder_blocks(), feature_on=feature_on)


def _holds_form(node: Node) -> bool:
    return block_type_of(node) == "form" or any(map(_holds_form, node.get("blocks", {}).values()))


async def render_builder_page(
    ctx: RequestContext,
    parsed: Document,
    embedded_videos: EmbeddedVideos,
    options: ReadOptions | None = None,
    source: FormSource | None = None,
) -> BuilderPage:
    """A parsed page as of now: its icons brought along, its data read, its links answered as today's addresses.

    `source` is the published document it is, which a section with a form carries; a preview has none.
    """
    registry = builder_blocks()
    with_icons, drawings = resolve_icons(parsed, registry)
    with_data, read_failed = await resolve_builder_data(ctx, with_icons, options or ReadOptions())
    targets = await read_link_targets(ctx, collect_link_refs(with_data, registry))
    document = without_lost_windows(resolve_links(with_data, targets, registry), registry)

    def section(node_id: str) -> BuilderSection:
        node = document["sections"][node_id]
        drawn: BuilderSection = {
            "id": node_id,
            "componentType": block_type_of(node),
            "props": section_props(node, node_id, registry),
            "embeddedVideos": embedded_videos,
        }
        if source and _holds_form(node):
            drawn["formSource"] = source
        return drawn

    page: BuilderPage = {"sections": [section(node_id) for node_id in document["order"]]}
    if "settings" in document:
        page["settings"] = document["settings"]
    if read_failed:
        page["readFailed"] = True
    if drawings:
        page["icons"] = drawings
    return page


def page_document_of(ctx: RequestContext, name: str | None, document: Document) -> Document:
    """A parsed document as the page `name` draws it: its trail where the design gives it one, no refused action."""
    if page_takes_trail(name, (ctx.tenant or {}).get("schemaName")):
        document = with_placed_trail(document)
    return without_refused_actions(document, builder_blocks(), lambda kind: page_takes_action(name, kind))


async def builder_page_of(
    ctx: RequestContext, name: str | None, resolved: Mapping[str, Any], options: ReadOptions
) -> BuilderPage:
    """The page `name` of Django, parsed and rendered in one go: a preview, whose document is not cached."""
    document = page_document_of(ctx, name, parse_builder_page(store_feature_of(ctx), resolved["page"]))
    return await render_builder_page(ctx, document, resolved["embeddedVideos"], options)


# --- the menus and the sections around them ---


def _only_sections(document: Document, ids: Sequence[str]) -> Document:
    """A document cut to the sections `ids`, so that nothing is read for another of them."""
    return {**document, "order": list(ids), "sections": {node_id: document["sections"][node_id] for node_id in ids}}


def _section_type(document: Document, node_id: str) -> str:
    return block_type_of(document["sections"][node_id])


async def _group_sections(
    ctx: RequestContext,
    group: str,
    document: Document,
    embedded_videos: EmbeddedVideos,
    options: ReadOptions,
    source: FormSource | None,
) -> dict[str, Any]:
    """The store's own sections around the working part of `group`, in the order saved.

    Those before it go above, the others below, and all of them above where a document has none, since a missing one is
    drawn last. It never raises: a read that only these sections need leaves them out and says so (`readFailed`), so
    the menus do not wait on it and no cache keeps an answer without them.
    """
    order = [node_id for node_id in document["order"] if _section_type(document, node_id) in group_accepts(group)]
    if not order:
        return {}
    anchor_type = group_anchor(group)
    before_anchor = set(takewhile(lambda node_id: _section_type(document, node_id) != anchor_type, document["order"]))
    try:
        page = await render_builder_page(ctx, _only_sections(document, order), embedded_videos, options, source)
    except Exception as error:
        log.error(action="builder:group-sections", group=group, error=error)
        return {"readFailed": True}
    above = [section for section in page["sections"] if section["id"] in before_anchor]
    below = [section for section in page["sections"] if section["id"] not in before_anchor]
    return {
        **({f"{group}Above": above} if above else {}),
        **({f"{group}Below": below} if below else {}),
        **{name: page[name] for name in ("icons", "readFailed") if name in page},
    }


async def builder_navigation_of(
    ctx: RequestContext,
    groups: Mapping[str, Any],
    embedded_videos: EmbeddedVideos,
    options: ReadOptions | None = None,
    sources: Mapping[str, FormSource] | None = None,
) -> dict[str, Any]:
    """The store's menus from its section group documents (`header`, `mobile`, `footer`), as the chrome reads them.

    A link to something gone or taken away by a switched-off feature is hidden. The header and the footer may hold
    sections of the store's own over and under their working part, drawn as a page's are; a form among them is
    answered by the published document of its group (`sources`). The menus read for their own links alone.
    """
    registry, feature_on = builder_blocks(), store_feature_of(ctx)
    parsed = {name: parse_document(raw, "group", registry, feature_on=feature_on) for name, raw in groups.items()}

    async def around() -> list[dict[str, Any]]:
        return await asyncio.gather(
            *(
                _group_sections(
                    ctx, group, parsed[group], embedded_videos, options or ReadOptions(), (sources or {}).get(group)
                )
                for group in ANCHORED_GROUPS
                if group in parsed
            )
        )

    async def menus() -> tuple[list[dict[str, Any]], IconDrawings]:
        documents: list[Document] = []
        icons: IconDrawings = {}
        for name, document in parsed.items():
            own = [
                node_id for node_id in document["order"] if _section_type(document, node_id) not in group_accepts(name)
            ]
            drawn, drawings = resolve_icons(_only_sections(document, own), registry)
            documents.append(drawn)
            icons |= drawings
        refs = [ref for document in documents for ref in collect_link_refs(document, registry)]
        targets = await read_link_targets(ctx, refs)
        return [navigation_items(resolve_links(document, targets, registry), registry) for document in documents], icons

    sections, (items, icons) = await asyncio.gather(around(), menus())
    navigation: dict[str, Any] = {}
    nodes: dict[str, str] = {}
    for part in (*items, *sections):
        nodes |= part.get("nodes", {})
        icons |= part.get("icons", {})
        navigation |= part
    navigation = {name: value for name, value in navigation.items() if name not in ("nodes", "icons")}
    return {**navigation, **({"nodes": nodes} if nodes else {}), **({"icons": icons} if icons else {})}
