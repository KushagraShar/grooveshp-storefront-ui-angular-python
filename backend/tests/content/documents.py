"""Documents of the page builder, as Django's release holds them."""

from typing import Any

from tests.commerce.samples import TIMESTAMP, Json


def node(type_: str, settings: Json, **children: Json) -> Json:
    """A section or block; `type_` with its version, as a document of that version stored it."""
    return {"type": type_, "settings": settings, "blocks": children, "blockOrder": list(children)}


def published_document(key: str, *, version: int = 1, **sections: Json) -> Json:
    return {"key": key, "version": version, "sections": sections, "order": list(sections)}


def group(name: str, menu: Json, *, version: int = 1) -> Json:
    """The header, the mobile menu or the footer, with nothing in it but its menu."""
    return published_document(f"group:{name}", version=version, menu=menu)


def release(*, pages: tuple[str, ...] = (), theme: Json | None = None, **changes: Any) -> Json:
    """The outline of the store's current release (`/builder/published`); `pages` are the keys it holds."""
    return {
        "release": 3,
        "embeddedVideos": [],
        "locale": "el",
        "theme": theme and {**published_document("theme"), "settings": theme},
        "groups": {},
        "pages": [{"key": key, "kind": "template", "updatedAt": TIMESTAMP} for key in pages],
        **changes,
    }


def sections_of(navigation: Json, *places: str) -> list[Json]:
    """The store's own sections around its menus."""
    return [section for place in places for section in navigation.get(place, [])]
