"""Whether a text a store wrote shows anything, and in which languages a record is written.

Django fills `translatedLocales` of a content page and of a post by the same rule (`has_visible_content`): change them
together.
"""

import re
import unicodedata
from collections.abc import Mapping
from typing import Any, Final

from app.shared.utils.inline_style import split_declarations, without_style_comments
from app.shared.utils.pictographs import PICTOGRAPHS

# Media that shows something only when it has something to load: the attribute it loads from.
_SOURCE_ATTRIBUTES: Final = {
    "img": "src", "iframe": "src", "embed": "src", "video": "src", "audio": "src", "source": "src", "object": "data",
}  # fmt: skip
# Elements with no end tag.
VOID_ELEMENTS: Final = frozenset({
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr",
})  # fmt: skip
# One token of markup: a comment or declaration, a tag (with its name and attribute text), or text.
MARKUP_TOKEN: Final = re.compile(
    r"<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[^>]*>"
    r"|<(?P<closing>/?)(?P<name>[a-z][^\s/>]*)(?P<attributes>(?:\"[^\"]*\"|'[^']*'|[^'\">])*)>|[^<]+|<",
    re.IGNORECASE,
)
_ATTRIBUTE: Final = re.compile(r"([^\s\"'<>/=]+)(?:\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s\"'=<>`]+)))?")

# A character reference: numeric (`&#32;`, `&#x20;`) or one of the named ones that are white space.
_CHARACTER_REFERENCE: Final = re.compile(
    r"&(?:#([0-9]+)|#x([\da-f]+)"
    r"|(nbsp|ensp|emsp|emsp13|emsp14|numsp|puncsp|thinsp|hairsp|ThinSpace|NewLine|Tab));?",
    re.IGNORECASE | re.ASCII,
)
_NAMED_WHITE_SPACE: Final = {
    "nbsp": "\u00a0", "ensp": "\u2002", "emsp": "\u2003", "emsp13": "\u2004", "emsp14": "\u2005", "numsp": "\u2007",
    "puncsp": "\u2008", "thinsp": "\u2009", "hairsp": "\u200a", "thinspace": "\u2009", "newline": "\n", "tab": "\t",
}  # fmt: skip
# What JavaScript's `trim` takes off, a byte order mark included.
_WHITE_SPACE: Final = (
    " \t\n\v\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029"
    "\u202f\u205f\u3000\ufeff"
)

# What hides an element from a reader and the sanitiser keeps: declarations of its `style`, and the storefront's own
# utility classes.
_HIDING_STYLE: Final = re.compile(
    r"display:none|visibility:(?:hidden|collapse)|content-visibility:hidden|opacity:(?:0+(?:\.0*)?|\.0+)%?"
)
_HIDING_CLASSES: Final = frozenset({"collapse", "hidden", "invisible", "opacity-0", "sr-only"})


def parse_attributes(attribute_text: str) -> dict[str, str]:
    """The attributes of a tag, names in lower case, a value-less one `''`."""
    return {
        match[1].lower(): next((value for value in match.groups()[1:] if value is not None), "")
        for match in _ATTRIBUTE.finditer(attribute_text)
    }


def _decode_white_space(data: str) -> str:
    """`data` with the character references that stand for white space decoded.

    Any other reference is a character of text either way and is left as written; a numeric one outside Unicode is the
    replacement character, text too.
    """

    def decoded(match: re.Match[str]) -> str:
        decimal, hexadecimal, named = match.groups()
        if named:
            return _NAMED_WHITE_SPACE[named.lower()]
        code_point = int(decimal) if decimal else int(hexadecimal, 16)
        return chr(code_point) if 0 < code_point <= 0x10FFFF else "\ufffd"

    return _CHARACTER_REFERENCE.sub(decoded, data)


def _hides_content(attributes: Mapping[str, str]) -> bool:
    """Whether a reader never sees what this element holds: the `hidden` attribute, or a hiding style or class."""
    if "hidden" in attributes or not _HIDING_CLASSES.isdisjoint(attributes.get("class", "").split()):
        return True
    # The quotes of an attribute's value are stored as references, whose `;` ends no declaration.
    style = re.sub(r"&(?:quot|#34);", '"', attributes.get("style", ""))
    style = re.sub(r"&(?:apos|#39);", "'", style)
    return any(
        _HIDING_STYLE.fullmatch(re.sub(r"\s+", "", declaration.lower()).removesuffix("!important"))
        for declaration in split_declarations(without_style_comments(style))
    )


def has_visible_content(value: str | None) -> bool:
    """Whether a rich text is WRITTEN: it shows text, or media with a source, rather than markup alone.

    An editor saves an emptied field as `""`, `<p></p>` or `<p>&nbsp;</p>`, so its presence is no evidence of a
    document. An element that hides itself shows nothing, nor does its content; a frame's own text is never shown, and
    an image or frame with no source loads nothing; inline `svg` counts.
    """
    # One flag per open element: whether it is hidden. Anything inside an open hidden element is hidden too.
    hidden_around: list[bool] = []
    for token in MARKUP_TOKEN.finditer(value or ""):
        name = token["name"]
        if name is None:
            is_markup = token[0].startswith(("<!", "<?"))
            if not is_markup and not any(hidden_around) and _decode_white_space(token[0]).strip(_WHITE_SPACE):
                return True
            continue
        tag = name.lower()
        if token["closing"]:
            if tag not in VOID_ELEMENTS and hidden_around:
                hidden_around.pop()
            continue
        attributes = parse_attributes(token["attributes"])
        is_hidden = _hides_content(attributes)
        source = attributes.get(_SOURCE_ATTRIBUTES.get(tag, ""), "").strip(_WHITE_SPACE)
        if not is_hidden and not any(hidden_around) and (tag == "svg" or source):
            return True
        # `<x/>` opens and closes at once.
        if tag not in VOID_ELEMENTS and not token["attributes"].rstrip().endswith("/"):
            hidden_around.append(is_hidden or tag == "iframe")
    return False


# The letters nobody sees that are neither format characters nor marks: the Hangul fillers.
_INVISIBLE_LETTERS: Final = frozenset("\u115f\u1160\u3164\uffa0")
_PICTOGRAPH: Final = re.compile(f"[{PICTOGRAPHS}]")


def _is_visible(character: str) -> bool:
    if unicodedata.category(character)[0] in "LN":
        return character not in _INVISIBLE_LETTERS
    return _PICTOGRAPH.match(character) is not None


def has_visible_word(value: str) -> bool:
    """Whether a plain text has a word, or an emoji, a reader sees.

    A link's label without one (a space, a zero-width one) is a link nobody can read or name, so it is drawn nowhere.
    """
    return any(map(_is_visible, value))


def translated_locales(translations: Mapping[str, Mapping[str, Any] | None] | None, field: str) -> list[str]:
    """The locales a row's `field` is written in, read from its `translations` map.

    The one answer for every place that states a page's languages, so a blank translation is left out everywhere.
    """
    return [
        code
        for code, translation in (translations or {}).items()
        if isinstance(text := (translation or {}).get(field), str) and has_visible_content(text)
    ]
