"""A store's own texts are compiled, described and refused as the original does."""

from typing import Any

import pytest

from app.schemas.body.text_validate import TextValidateBody
from app.shared.utils.message_shape import analyze_message
from app.texts.catalogue import text_catalogue_document
from app.texts.validation import validate_text
from tests.content.golden import golden

TEXTS = golden("texts")


@pytest.mark.parametrize("message", TEXTS["messages"], ids=lambda message: ascii(message["source"]))
def test_message_shapes(message: dict[str, Any]) -> None:
    errors, shape = analyze_message(message["source"])
    assert errors == message["errors"]
    assert shape == message["shape"]


def test_validation() -> None:
    for case in TEXTS["validations"]:
        assert (validate_text(TextValidateBody(**case["input"])) or {"ok": True}) == case["answer"], case["input"]


@pytest.mark.parametrize("document", TEXTS["documents"], ids=lambda document: str(document["schema"]))
def test_catalogue_views(document: dict[str, Any]) -> None:
    served = text_catalogue_document(document["schema"])
    assert served.hash == document["hash"]
    # The original counts UTF-16 units.
    assert len(served.json.encode("utf-16-le")) // 2 == document["length"]
