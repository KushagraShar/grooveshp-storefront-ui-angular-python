"""The seed data: what the store sells, says and knows before anybody touches it."""

import json
from functools import cache
from pathlib import Path
from typing import Any

FOLDER = Path(__file__).parent


@cache
def _text(name: str) -> str:
    return (FOLDER / name).read_text(encoding="utf-8")


def read_json(name: str) -> Any:
    """A fresh copy of a seed file, which the caller may change."""
    return json.loads(_text(name))
