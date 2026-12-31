"""What each step of a block's `upgrade` does.

The steps are data the catalogue serves, and Django runs the same ones on what it stores: a new version of a block is
stated in the block alone, and only a new KIND of step is written here and there. A step that finds nothing to work on
changes nothing: the setting is then left out, or as it was.
"""

from collections.abc import Callable, Iterable, Sequence
from copy import deepcopy
from functools import reduce
from typing import Any, Final, cast

from app.builder.definitions import UpgradeStep
from app.builder.icons import builder_icon_of
from app.builder.nodes import Node, NodeBody, Settings
from app.builder.pointers import parse_pointer
from app.builder.static_parts import static_child_id

type _Path = Sequence[str]

# What the first product rails called their orderings, and what each one sorted by. `featured` was the view count, not
# an arrangement of the merchant's.
_FIRST_ORDERINGS: Final = {
    "featured": "mostViewed",
    "newest": "newest",
    "popular": "mostLiked",
    "discounted": "discounted",
    "rating": "topRated",
}

# No value: `None` is one a document may hold.
_NOTHING: Final = object()


def _is_number(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _held(settings: Settings, path: _Path) -> Any:
    """The value at `path`, or `_NOTHING` where the settings hold none."""
    value: Any = settings
    for key in path:
        if not isinstance(value, dict) or key not in value:
            return _NOTHING
        value = value[key]
    return value


def _without(settings: Settings, path: _Path) -> Settings:
    """`settings` without the key at `path`; an object setting keeps its other keys."""
    key, *rest = path
    if key not in settings:
        return settings
    if not rest:
        return {name: value for name, value in settings.items() if name != key}
    inner = settings[key]
    return {**settings, key: _without(inner, rest)} if isinstance(inner, dict) else settings


def _with_value(settings: Settings, path: _Path, value: Any) -> Settings:
    """`settings` with `value` at `path`, in objects made on the way; unchanged where something else is in the way."""
    key, *rest = path
    if not rest:
        return {**settings, key: value}
    inner = settings.get(key, {})
    return {**settings, key: _with_value(inner, rest, value)} if isinstance(inner, dict) else settings


# --- steps that read and write a node's settings alone; `before` is what they were when this version's steps began ---


def _drop(settings: Settings, step: UpgradeStep, _before: Settings) -> Settings:
    return _without(settings, parse_pointer(step["at"]))


def _rename(settings: Settings, step: UpgradeStep, _before: Settings) -> Settings:
    """Where both the old name and the new one hold something, the new one stays."""
    source, target = parse_pointer(step["at"]), parse_pointer(step["to"])
    held = (_held(settings, target), _held(settings, source))
    # An empty text holds nothing; `false` and `0` are what somebody chose.
    value = next((value for value in held if value is not _NOTHING and value != ""), _NOTHING)
    kept = _without(_without(settings, source), target)
    return kept if value is _NOTHING else _with_value(kept, target, value)


def _map(settings: Settings, step: UpgradeStep, _before: Settings) -> Settings:
    """A choice's value becomes what it is called now; one mapped to nothing goes, and the default is drawn."""
    path = parse_pointer(step["at"])
    value = _held(settings, path)
    if not isinstance(value, str) or value not in step["values"]:
        return settings
    renamed = step["values"][value]
    return _without(settings, path) if renamed is None else _with_value(settings, path, renamed)


def _set(settings: Settings, step: UpgradeStep, _before: Settings) -> Settings:
    path = parse_pointer(step["at"])
    if _held(settings, path) is not _NOTHING:
        return settings
    # A copy: what a step states is its block's, and what a node holds is the node's own.
    return _with_value(settings, path, deepcopy(step["value"]))


def _icon(settings: Settings, _step: UpgradeStep, _before: Settings) -> Settings:
    """An icon was free text: a name of the list of then is written as its entry, any other goes."""
    icon = settings.get("icon")
    if not isinstance(icon, str):
        return settings
    kept = _without(settings, ("icon",))
    listed = builder_icon_of(icon)
    return {**kept, "icon": listed} if listed else kept


def _mark(settings: Settings, step: UpgradeStep, before: Settings) -> Settings:
    """A node this version's steps left with neither picture nor icon gets one: its block refuses it without a mark."""
    lost_a_setting = any(key not in settings for key in before)
    if lost_a_setting and "image" not in settings and not settings.get("icon"):
        return {**settings, "icon": step["icon"]}
    return settings


def _nav_link(settings: Settings, _step: UpgradeStep, _before: Settings) -> Settings:
    """`page`, `contentPage`, `route` or `href` is the one link setting `to`."""
    names = ("page", "contentPage", "route", "href")
    kept = {name: value for name, value in settings.items() if name not in names}
    name = next((name for name in names if isinstance(settings.get(name), str)), None)
    if name is None:
        return kept
    target = settings[name]
    is_record = name in ("page", "contentPage")
    return {**kept, "to": {"ref": {"kind": name, "id": target}} if is_record else {name: target}}


def _product_rail(settings: Settings, step: UpgradeStep, _before: Settings) -> Settings:
    """`ordering`, `categoryId` and `pageSize` are the one list `products`.

    `columns` never changed what was drawn: the page size always won.
    """
    names = ("ordering", "categoryId", "pageSize", "columns")
    ordering, category, page_size = (settings.get(name) for name in names[:3])
    limit: Any = page_size if _is_number(page_size) else step["limit"]
    known = ordering if isinstance(ordering, str) and ordering in _FIRST_ORDERINGS else step["ordering"]
    return {
        **{name: value for name, value in settings.items() if name not in names},
        "products": {
            "mode": "filter",
            **({"categories": [category]} if _is_number(category) else {}),
            "ordering": _FIRST_ORDERINGS[known],
            "limit": min(limit, step["most"]),
        },
    }


def _product_categories(settings: Settings, step: UpgradeStep, _before: Settings) -> Settings:
    """`parentId` and `limit` are the one list `categories`."""
    parent, limit = settings.get("parentId"), settings.get("limit")
    limit = limit if _is_number(limit) else step["limit"]
    kept = {name: value for name, value in settings.items() if name not in ("parentId", "limit")}
    if _is_number(parent):
        return {**kept, "categories": {"mode": "children", "parent": parent, "limit": limit}}
    return {**kept, "categories": {"mode": "roots", "limit": limit}}


_SETTINGS_STEPS: Final[dict[str, Callable[[Settings, UpgradeStep, Settings], Settings]]] = {
    "drop": _drop,
    "rename": _rename,
    "map": _map,
    "set": _set,
    "icon": _icon,
    "mark": _mark,
    "navLink": _nav_link,
    "productRail": _product_rail,
    "productCategories": _product_categories,
}


# --- steps that make children ---


def _with_children(body: NodeBody, parts: Iterable[tuple[str, Node]]) -> NodeBody:
    """A node's body with `parts` as its last children; one it has already stays as it is."""
    blocks = body.get("blocks", {})
    made = {part_id: part for part_id, part in parts if part_id not in blocks}
    return {**body, "blocks": {**blocks, **made}, "blockOrder": [*body.get("blockOrder", []), *made]}


def _part(body: NodeBody, step: UpgradeStep, node_id: str) -> NodeBody:
    """A static part, made from the settings of the node it names, which leave the node."""
    settings = body["settings"]
    held = {name: _held(settings, parse_pointer(pointer)) for name, pointer in step["settings"].items()}
    part: Node = {
        "type": step["type"],
        "settings": {name: value for name, value in held.items() if value is not _NOTHING},
    }
    taken = list(step["settings"].values())
    shown_by = step.get("shownBy")
    if shown_by:
        taken.append(shown_by)
        if _held(settings, parse_pointer(shown_by)) is not True:
            part["disabled"] = True
    kept = reduce(lambda left, pointer: _without(left, parse_pointer(pointer)), taken, settings)
    return _with_children({**body, "settings": kept}, [(static_child_id(node_id, step["slot"]), part)])


def _artwork_slide(slide_id: str, image: Any, mobile_image: Any, link: Any) -> Node:
    """A slide of its picture alone, whose primary button holds the link and no label."""

    def part(slot: str, block_type: str, settings: Settings) -> tuple[str, Node]:
        return static_child_id(slide_id, slot), {"type": block_type, "settings": settings}

    pictures = {"image": image, "mobileImage": mobile_image}
    body = _with_children(
        {"settings": {}},
        [
            part("primaryButton", "button@1", {} if link is _NOTHING else {"to": link}),
            part("secondaryButton", "button@1", {}),
            part("image", "image@1", {name: value for name, value in pictures.items() if value is not _NOTHING}),
        ],
    )
    return cast(Node, {"type": "hero_slide@4", **body})


def _artworks(body: NodeBody, node_id: str) -> NodeBody:
    """The hero carousel's flat lists as slides.

    The desk's `artworks`, a phone's own at the same positions in `mobileArtworks`, and one `link` for them all. Slides
    that show won over the lists, so with any of them the lists go without a slide. A slide's id is derived from the
    carousel's; a number whose id a hidden slide already has is passed over.
    """
    names = ("artworks", "mobileArtworks", "link")
    settings = body["settings"]
    link = settings.get("link", _NOTHING)
    desk, phone = (value if isinstance(value := settings.get(name), list) else [] for name in names[:2])
    kept: NodeBody = {**body, "settings": {name: value for name, value in settings.items() if name not in names}}
    slides = body.get("blocks", {})
    if any(not slide.get("disabled") for slide in slides.values()):
        return kept

    made: list[tuple[str, Node]] = []
    number = 0
    while len(made) < max(len(desk), len(phone)):
        number += 1
        slide_id = static_child_id(node_id, f"slide{number}")
        if slide_id not in slides:
            index = len(made)
            image, mobile_image = (pictures[index] if index < len(pictures) else _NOTHING for pictures in (desk, phone))
            made.append((slide_id, _artwork_slide(slide_id, image, mobile_image, link)))
    return _with_children(kept, made) if made else kept


def run_upgrade_steps(body: NodeBody, steps: Iterable[UpgradeStep], node_id: str) -> NodeBody:
    """A node's body one version on: `steps`, one after the other."""
    before = body["settings"]
    for step in steps:
        match step["do"]:
            case "part":
                body = _part(body, step, node_id)
            case "artworks":
                body = _artworks(body, node_id)
            case kind:
                body = {**body, "settings": _SETTINGS_STEPS[kind](body["settings"], step, before)}
    return body
