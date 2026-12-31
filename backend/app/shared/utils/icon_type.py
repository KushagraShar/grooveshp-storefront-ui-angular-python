"""The type of an icon file, by its extension."""

import re
from typing import Final

_ICON_TYPES: Final = {
    "png": "image/png",
    "svg": "image/svg+xml",
    "ico": "image/x-icon",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
}


def icon_mime_type(url: str) -> str | None:
    """The type to declare for a store's favicon, `None` for one whose extension says nothing.

    A browser skips an icon whose declared type disagrees with the file, and sniffs one declared without a type.
    """
    file = re.split(r"[?#]", url, maxsplit=1)[0].rpartition("/")[2]
    return _ICON_TYPES.get(file.rpartition(".")[2].lower()) if "." in file else None
