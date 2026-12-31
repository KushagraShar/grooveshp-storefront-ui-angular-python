"""What a path and a document key say of the page builder."""

from typing import Final, NamedTuple
from urllib.parse import parse_qsl

from app.shared.constants.builder_editor import (
    BUILDER_CANVAS_QUERY,
    BUILDER_EDITOR_ROUTE,
    BUILDER_SHARE_ROUTE,
)
from app.shared.i18n.locale_from_path import split_locale
from app.shared.utils.private_preview import PRIVATE_PAGES
from app.shared.utils.static_layout_routes import STATIC_LAYOUT_ROUTES, LayoutRecordKind, LayoutTemplate

_PAGE_KINDS: Final = ("page", "template")


class DocumentName(NamedTuple):
    kind: str
    # `None` for `theme`, the one document of its kind.
    name: str | None


def is_builder_editor_path(path: str) -> bool:
    """Whether a path is the page editor's own page, in any language.

    The editor is not the store: it is drawn in the platform's look, so the store's design, theme tokens and font
    faces stay off it. The store itself is what its preview frame shows.
    """
    return split_locale(path.partition("?")[0])[1] == BUILDER_EDITOR_ROUTE


def is_builder_share_path(path: str) -> bool:
    """Whether a path is a share-preview link, in any language."""
    return split_locale(path.partition("?")[0])[1].startswith(f"{BUILDER_SHARE_ROUTE}/")


def has_builder_canvas_marker(path: str) -> bool:
    """Whether a request path (with its query) asks for a store page as the editor's preview."""
    query = path.partition("#")[0].partition("?")[2]
    return any(name == BUILDER_CANVAS_QUERY for name, _ in parse_qsl(query, keep_blank_values=True))


def parse_builder_document_key(key: str) -> DocumentName:
    """A document key's kind and name: `group:header` is a `group` named `header`."""
    kind, _, name = key.partition(":")
    return DocumentName(kind, name or None)


def is_page_document(key: str) -> bool:
    """Whether a document key is a page the store draws on its own: a page it made, or a template."""
    return parse_builder_document_key(key).kind in _PAGE_KINDS


def _template_of(key: str) -> LayoutTemplate | None:
    kind, name = parse_builder_document_key(key)
    return STATIC_LAYOUT_ROUTES.get(name) if kind == "template" and name else None


def builder_document_path(key: str) -> str | None:
    """Where the store draws a page document alone: a template at its route, a page the store made at its own slug.

    `None` for a document no page draws alone: the theme, a section group, a template with no route of its own.
    """
    kind, name = parse_builder_document_key(key)
    if kind == "page" and name:
        return f"/{name}"
    template = _template_of(key)
    return template.path if template else None


def builder_document_record(key: str) -> LayoutRecordKind | None:
    """The kind of record whose every page draws a document around it (every blog post its article's template)."""
    template = _template_of(key)
    return template.record if template else None


def builder_document_is_private(key: str) -> bool:
    """Whether a document's page is private, previewed on sample data with nobody behind it."""
    kind, name = parse_builder_document_key(key)
    return kind == "template" and name in PRIVATE_PAGES


def builder_document_outlet(key: str) -> str | None:
    """The address the editor previews a template at whose pages no link can name, or whose page is private."""
    template = _template_of(key)
    return template.preview if template else None
