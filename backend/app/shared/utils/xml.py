"""Text inside XML."""

import re
from typing import Final

_ESCAPES: Final = str.maketrans({"&": "&amp;", '"': "&quot;", "'": "&apos;", "<": "&lt;", ">": "&gt;"})
# What XML 1.0 cannot hold, escaped or not (a control character pasted into a title).
_NOT_XML: Final = re.compile("[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\U00010000-\U0010ffff]")


def escape_xml(text: str) -> str:
    return text.translate(_ESCAPES)


def without_invalid_xml(text: str) -> str:
    return _NOT_XML.sub("", text)
