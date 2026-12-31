"""What the original answered for a set of inputs.

`tools/export-catalogues` writes the files: `golden.mjs` asks the original's modules, and `capture_documents.py`, for
`seo_documents.json`, a running original.
"""

from pathlib import Path
from typing import Any

import orjson

GOLDEN_DIR = Path(__file__).parent / "golden"


def golden(name: str) -> Any:
    return orjson.loads((GOLDEN_DIR / f"{name}.json").read_bytes())
