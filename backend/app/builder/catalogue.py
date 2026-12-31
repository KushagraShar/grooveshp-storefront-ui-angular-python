"""The page builder's block catalogue of this build, which Django checks every save of a document against."""

from dataclasses import dataclass
from functools import cache

import orjson

from app.shared.data_files import DATA_DIR
from app.shared.theme.design import OWN_DESIGN_SCHEMAS


@dataclass(frozen=True, slots=True)
class BlockCatalogueDocument:
    """The catalogue as it is served, and the hash of its content."""

    hash: str
    json: bytes


@cache
def _document(name: str) -> BlockCatalogueDocument:
    json = (DATA_DIR / name).read_bytes()
    return BlockCatalogueDocument(orjson.loads(json)["hash"], json)


def block_catalogue_document(schema: str | None) -> BlockCatalogueDocument:
    """The catalogue as the design of the store named `schema` has it; without one the whole build's, for tooling.

    The blocks and page types are the same for every store; the theme's contrast rules and the standard documents are
    a design's.
    """
    if schema is None:
        return _document("block_catalogue.json")
    return _document(f"block_catalogue.{schema if schema in OWN_DESIGN_SCHEMAS else 'volt'}.json")
