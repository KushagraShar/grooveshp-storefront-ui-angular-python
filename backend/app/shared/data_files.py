"""The files under `app/data`: what the original project computes at build time from its TypeScript.

`tools/export-catalogues/export.mjs` writes them; its header says how to run it again.
"""

from pathlib import Path
from typing import Any, Final

import orjson

DATA_DIR: Final = Path(__file__).resolve().parent.parent / "data"


def load_data(name: str) -> Any:
    return orjson.loads((DATA_DIR / name).read_bytes())
