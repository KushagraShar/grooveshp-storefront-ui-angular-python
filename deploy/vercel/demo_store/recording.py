"""What `record.py` copied from the platform."""

import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any

FOLDER = Path(__file__).parent / "recording"
PHOTOGRAPHS = FOLDER / "photographs"
MOMENT = re.compile(r'"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?[+-]\d\d:\d\d)"')


def _text(name: str) -> str:
    return (FOLDER / f"{name}.json").read_text(encoding="utf-8")


_recorded = datetime.fromisoformat(json.loads(_text("about"))["recordedAt"])
AGE = datetime.now(_recorded.tzinfo) - _recorded


def read(name: str) -> Any:
    """A fresh copy of a recorded file, which the caller may change.

    Every moment in it is as far from today as it was from the day of the recording: an offer still runs for a month,
    and the last order of the demo account is still a day old.
    """

    def moved(found: re.Match[str]) -> str:
        return f'"{(datetime.fromisoformat(found[1]) + AGE).isoformat()}"'

    return json.loads(MOMENT.sub(moved, _text(name)))
