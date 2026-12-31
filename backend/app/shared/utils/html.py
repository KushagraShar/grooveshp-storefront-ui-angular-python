"""Rich text of the store as text, and text as HTML."""

import re
from typing import Final

_TAG: Final = re.compile(r"<[^>]*>")
_ENTITY: Final = re.compile(r"&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});")
_NAMED_ENTITIES: Final = {
    "amp": "&",
    "lt": "<",
    "gt": ">",
    "quot": '"',
    "apos": "'",
    "nbsp": " ",
    "hellip": "…",
    "mdash": "—",
    "ndash": "–",
    "laquo": "«",
    "raquo": "»",
    "lsquo": "‘",
    "rsquo": "’",
    "ldquo": "“",
    "rdquo": "”",
}
# A tag of an element that ends a line, and `<br>` and `<hr>`.
_BLOCK_BOUNDARY: Final = re.compile(
    r"</?(?:address|article|aside|blockquote|br|dd|details|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|main"
    r"|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)\b[^>]*>",
    re.IGNORECASE,
)
_ATTRIBUTE_ESCAPES: Final = str.maketrans({"&": "&amp;", '"': "&quot;", "'": "&#39;", "<": "&lt;", ">": "&gt;"})


def strip_html_tags(html: str) -> str:
    """`html` without its tags, taken off until none is left: `<scr<script>ipt>` hides one from a single pass."""
    previous = ""
    while html != previous:
        previous, html = html, _TAG.sub("", html)
    return html


def _decoded(match: re.Match[str]) -> str:
    reference = match[1]
    if not reference.startswith("#"):
        return _NAMED_ENTITIES.get(reference, match[0])
    code = int(reference[2:], 16) if reference[1] in "xX" else int(reference[1:])
    is_character = 0 < code <= 0x10FFFF and not 0xD800 <= code <= 0xDFFF
    return chr(code) if is_character else match[0]


def decode_html_entities(html: str) -> str:
    """The character references an editor's rich text leaves behind, each decoded exactly once.

    One pass for all of them: `&lt;` before `&amp;` would turn the text `&amp;lt;` into `<`.
    """
    return _ENTITY.sub(_decoded, html)


def escape_html_attribute(text: str) -> str:
    """Text made safe inside a double-quoted attribute of HTML built as a string."""
    return text.translate(_ATTRIBUTE_ESCAPES)


def html_to_plain_text(html: str) -> str:
    """The text a reader sees. A block element ends a line, so its tags leave a space, which an inline one's do not.

    The tags go before the references are decoded, or an escaped `&lt;div&gt;` of the text would go with them.
    """
    return " ".join(decode_html_entities(strip_html_tags(_BLOCK_BOUNDARY.sub(" ", html))).split())
