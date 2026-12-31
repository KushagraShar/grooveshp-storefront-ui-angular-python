"""The editable texts of the storefront: what a store may replace, and what `GET /api/texts/catalogue` serves."""

import json
from collections.abc import Mapping
from dataclasses import dataclass
from functools import cache
from typing import Any

from app.shared.constants.text_catalogue import DEFAULT_TEXT_VIEW, GLOBAL_TEXT_NAMESPACE
from app.shared.data_files import load_data

type TextEntry = Mapping[str, Any]
"""A text: `namespace`, `key`, its `defaults` and `placeholders` by locale, and whether it is `locked`."""


@dataclass(frozen=True, slots=True)
class TextCatalogueDocument:
    """What one store's catalogue is: its JSON, and the hash of it."""

    hash: str
    json: str


@cache
def _catalogue() -> Mapping[str, Any]:
    return load_data("text_catalogue.json")


@cache
def _entries() -> Mapping[tuple[str, str], TextEntry]:
    return {(entry["namespace"], entry["key"]): entry for entry in _catalogue()["entries"]}


def _view_name_of(schema: str) -> str:
    """The view of a store: its own when the build has one, the default one for any other name.

    Schemas are tenant data the storefront does not know, so an unknown one is a store like the rest, never an error.
    """
    return schema if schema in _catalogue()["views"] else DEFAULT_TEXT_VIEW


def _is_rendered(namespace: str, view: str) -> bool:
    return namespace == GLOBAL_TEXT_NAMESPACE or namespace in _catalogue()["views"][view]["namespaces"]


@cache
def _document(view: str | None) -> TextCatalogueDocument:
    catalogue = _catalogue()
    if view is None:
        catalogue_hash, entries = catalogue["hash"], catalogue["entries"]
    else:
        catalogue_hash = catalogue["views"][view]["hash"]
        entries = [entry for entry in catalogue["entries"] if _is_rendered(entry["namespace"], view)]
    body = {"hash": catalogue_hash, "locales": catalogue["locales"], "entries": entries}
    return TextCatalogueDocument(catalogue_hash, json.dumps(body, ensure_ascii=False, separators=(",", ":")))


def text_catalogue_document(schema: str | None) -> TextCatalogueDocument:
    """The texts one store's storefront renders, plus `global`; without `schema`, every text (for tooling)."""
    return _document(None if schema is None else _view_name_of(schema))


def find_text_entry(namespace: str, key: str, schema: str | None = None) -> TextEntry | None:
    """The entry of `key` in `namespace`, if there is one and, given a `schema`, that store renders the namespace."""
    if schema is not None and not _is_rendered(namespace, _view_name_of(schema)):
        return None
    return _entries().get((namespace, key))
