"""Every block's settings are taken, cut down and refused with the words the original's Zod schemas use."""

from typing import Any

import pytest

from app.builder.definitions import builder_definitions
from app.builder.settings_schema import Schema, parse_settings
from tests.content.golden import golden

SETTINGS = golden("settings")


def answer(schema: Schema, value: Any) -> dict[str, Any]:
    result = parse_settings(schema, value)
    return {"parsed": result.value} if result.success else {"error": result.error_text()}


def expected(case: dict[str, Any]) -> dict[str, Any]:
    return {name: case[name] for name in ("parsed", "error") if name in case}


@pytest.mark.parametrize("block_type", SETTINGS["blocks"])
def test_block_settings(block_type: str) -> None:
    schema = builder_definitions().blocks[block_type].schema
    for case in SETTINGS["blocks"][block_type]:
        assert answer(schema, case["value"]) == expected(case), case["value"]


@pytest.mark.parametrize("kind", SETTINGS["roots"])
def test_document_root_settings(kind: str) -> None:
    schema = builder_definitions().roots[kind]
    for case in SETTINGS["roots"][kind]:
        assert answer(schema, case["value"]) == expected(case), case["value"]


@pytest.mark.parametrize("source", SETTINGS["descriptors"])
def test_list_descriptors(source: str) -> None:
    schema = builder_definitions().descriptors[source]
    for case in SETTINGS["descriptors"][source]:
        assert answer(schema, case["value"]) == expected(case), case["value"]
