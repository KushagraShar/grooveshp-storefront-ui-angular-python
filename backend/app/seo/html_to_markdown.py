"""HTML as Markdown, for a page's `.md` twin.

It follows what `mdream` (which writes the twins of the original storefront) makes of the markup a page and a merchant's
rich text are of. The tests compare the two.
"""

import re
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass, replace
from functools import partial
from html import escape as escape_html
from html import unescape
from string import punctuation
from typing import Final
from urllib.parse import urljoin

from app.seo.html_tree import Element

_HEADINGS: Final = {f"h{level}": level for level in range(1, 7)}
_LISTS: Final = frozenset(("ul", "ol", "menu"))
_CODE: Final = frozenset(("code", "kbd", "samp", "var"))
# What an inline element is written between.
_MARKS: Final = {
    **dict.fromkeys(("strong", "b", "dfn"), ("**", "**")),
    **dict.fromkeys(("em", "i", "cite"), ("*", "*")),
    **dict.fromkeys(("s", "del", "strike"), ("~~", "~~")),
    "q": ('"', '"'),
    **{tag: (f"<{tag}>", f"</{tag}>") for tag in ("sub", "sup", "ins", "mark", "u")},
}
# Elements that stand apart from what is around them. Any other, an Angular component's among them, is only its content.
_BLOCKS: Final = frozenset(
    ("p", "div", "section", "article", "header", "main", "figure", "hgroup", "search", "address", "caption")
)
# Controls, what repeats on every page, and what has no text of its own.
_LEFT_OUT: Final = frozenset(
    (
        *("form", "fieldset", "input", "textarea", "select", "button", "datalist"),
        *("nav", "aside", "footer", "head"),
        *("iframe", "object", "embed", "svg", "script", "style", "template", "noscript", "title"),
    )
)
_HIDDEN_STYLE: Final = re.compile(r"(?:display: ?none|visibility: ?hidden|position: ?(?:absolute|fixed))")

_WHITESPACE: Final = re.compile(r"[ \t\n\f\r]+")
_LANGUAGE_CLASS: Final = re.compile(r"(?:^|\s)lang(?:uage)?-(\S+)")
_SCRIPT: Final = re.compile(r"(?:javascript|vbscript|data):", re.IGNORECASE)
_SCHEME: Final = re.compile(r"[a-z][a-z\d+.-]*:", re.IGNORECASE)
_TRACKING_PARAMETER: Final = re.compile(r"utm_|fbclid|gclid|mc_eid|msclkid|oly_")

# Text that Markdown would read as markup.
_REFERENCE: Final = r"(?:[A-Za-z][A-Za-z0-9]{0,31}|#(?:[Xx][0-9A-Fa-f]{0,6}|[0-9]{0,7}))"
_SPECIAL: Final = re.compile(rf"[\\*_~`\[]|<(?=[A-Za-z!/?]|$)|&(?:{_REFERENCE};|(?={_REFERENCE}?$))")
# And only where a line starts: a heading, a list, a rule, a quote. The backslash goes behind an ordered list's number.
_SPECIAL_START: Final = re.compile(
    r"\d{1,9}(?=[.)](?:\s|$))|(?=#{1,6}(?:\s|$)|[-+](?:\s|$)|-[- \t]*$|>|=+\s*$)",
)


@dataclass(frozen=True, slots=True)
class _Place:
    """Where a piece of the page is, as far as its Markdown depends on it."""

    # On one line, so blocks cannot stand apart: a heading, a link, a cell.
    is_flat: bool = False
    in_item: bool = False
    in_link: bool = False
    in_heading: bool = False
    in_cell: bool = False
    in_quote: bool = False
    # Directly in an element written as HTML, where a reader takes the text as HTML too.
    in_html: bool = False
    # The marks the text already stands between.
    marks: frozenset[str] = frozenset()


class _Writer:
    """Markdown as it grows. What goes between two pieces is settled when the second one comes."""

    def __init__(self) -> None:
        self._parts: list[str] = []
        self._last = ""
        self._newlines = 0
        self._closed = ""
        self.owes_space = False
        self.starts_with_space = False
        # Whether a block has just begun or ended: text behind it is not of the same word.
        self.is_beside_block = False
        # The marker of a list that nothing has followed yet: the next list needs another, or it would continue it.
        self.list_marker = ""

    @property
    def is_empty(self) -> bool:
        return not self._parts

    @property
    def is_at_line_start(self) -> bool:
        return self._last in ("", "\n")

    def space(self) -> None:
        if self._parts:
            self.owes_space = True
        else:
            self.starts_with_space = True

    def text(self, text: str) -> None:
        if self._closed and not self.owes_space and text[0].isascii() and text[0].isalnum():
            before_mark = self._parts[-1].removesuffix(self._closed)[-1]
            if before_mark in punctuation:
                # `**Note.**That`: with a letter behind it, a mark that follows punctuation would not close.
                text = f"&#{ord(text[0])};{text[1:]}"
        apart = self.is_beside_block and self._last not in ("[", ">") and text[0] not in ".,!?:;_*`)]"
        self._put(text, needs_space=apart)

    def markup(self, markup: str, *, opening: str = "") -> None:
        """What begins with `opening`, apart from a word before it."""
        first = (opening or markup)[0]
        self._put(markup, needs_space=self._last not in tuple("[(>*_`") and first not in "])<.,!?:;*_`")

    def code(self, code: str, *, is_apart: bool) -> None:
        self._put(code, needs_space=self._last == "`" or (is_apart and self._last not in tuple("*_~[>")))

    def marked(self, mark: tuple[str, str], text: str) -> None:
        """`text` between two marks. Next to a piece with the same ones it becomes part of that piece."""
        opening, closing = mark
        if not self.owes_space and self._closed == closing:
            self._parts[-1] = f"{self._parts[-1].removesuffix(closing)}{text}{closing}"
        else:
            self.markup(f"{opening}{text}{closing}")
        self._closed = closing if opening == closing != '"' else ""

    def raw(self, markup: str) -> None:
        """A tag of an element written as HTML, next to what is there."""
        self._put(markup, needs_space=False)

    def line_break(self, written: str) -> None:
        self.owes_space = False
        self._append(written)

    def lines_apart(self, count: int) -> None:
        """Ends the line, and with a `count` of 2 leaves one empty."""
        self.owes_space = False
        if self._parts and self._newlines < count:
            self._append("\n" * (count - self._newlines))

    def markdown(self) -> str:
        return "".join(self._parts).strip(" \n")

    def _put(self, text: str, *, needs_space: bool) -> None:
        if not self.is_at_line_start and (self.owes_space or needs_space):
            text = f" {text}"
        self.owes_space = False
        self.is_beside_block = False
        self.list_marker = ""
        self._append(text)

    def _append(self, text: str) -> None:
        self._closed = ""
        ending = len(text) - len(text.rstrip("\n"))
        self._newlines = ending + (self._newlines if ending == len(text) else 0)
        self._parts.append(text)
        self._last = text[-1]


def _escaped(text: str, place: _Place, *, starts_line: bool) -> str:
    if place.in_html:
        return escape_html(text, quote=False)

    def backslashed(match: re.Match[str]) -> str:
        found = match.group()
        # `&T;` is no character reference: Markdown shows it as it is.
        return found if len(found) > 1 and unescape(found) == found else f"\\{found}"

    escaped = _SPECIAL.sub(backslashed, text)
    for character, is_special in (("]", place.in_link), ("|", place.in_cell), (">", place.in_quote)):
        if is_special:
            escaped = escaped.replace(character, f"\\{character}")
    if starts_line and (start := _SPECIAL_START.match(escaped)):
        escaped = f"{escaped[: start.end()]}\\{escaped[start.end() :]}"
    return escaped


def _fence_of(code: str, character: str, at_least: int) -> str:
    """The run of `character` that no run inside `code` can close."""
    longest = max((len(run) for run in re.findall(f"{character}+", code)), default=0)
    return character * max(at_least, longest + 1)


def _resource(url: str, title: str) -> str:
    """The part of a link or an image in parentheses."""
    target = f"<{url}>" if re.search(r"[\s()<>]", url) else url
    quoted = title.replace("\\", "\\\\").replace('"', '\\"')
    return f'({target} "{quoted}")' if title else f"({target})"


def _indented(text: str, indent: str, first: str) -> str:
    """`text` with `first` before its first line and `indent` before the others. Empty lines stay empty."""
    head, *rest = text.split("\n")
    return "\n".join(
        [f"{first}{head}" if head else first.rstrip(), *(f"{indent}{line}" if line else "" for line in rest)]
    )


def _is_hidden(element: Element) -> bool:
    if _HIDDEN_STYLE.search(element.attributes.get("style", "")):
        return True
    # A closed panel that the browser's own search opens is content all the same.
    return element.attributes.get("hidden", "until-found").lower() != "until-found"


def _shown(nodes: Iterable[Element | str]) -> Iterator[Element | str]:
    for node in nodes:
        if isinstance(node, str) or not (node.tag in _LEFT_OUT or _is_hidden(node)):
            yield node


def _members(element: Element, tags: Iterable[str], containers: frozenset[str] = _LISTS) -> Iterator[Element]:
    """The items of a list or the cells of a row, through the elements of components around them."""
    for child in _shown(element.children):
        if isinstance(child, Element):
            if child.tag in tags:
                yield child
            elif child.tag not in containers:
                yield from _members(child, tags, containers)


def _has_text(element: Element) -> bool:
    """Whether the element has text of its own, not only in a block or a heading inside it."""
    return any(
        bool(node.strip())
        if isinstance(node, str)
        else not (node.tag in _BLOCKS or node.tag in _HEADINGS or node.tag in _LISTS) and _has_text(node)
        for node in _shown(element.children)
    )


def heading_anchor(text: str) -> str:
    """The fragment a link names a heading with this text by."""
    words = re.sub(r"[^a-z0-9_ \t-]", "", text.lower(), flags=re.ASCII)
    return re.sub(r"[ \t-]+", "-", words).strip("-")


class _Converter:
    def __init__(self, origin: str, anchors: frozenset[str]) -> None:
        self._origin = origin
        # The headings of the page a link may lead to.
        self._anchors = anchors

    def write(self, nodes: Iterable[Element | str], out: _Writer, place: _Place) -> None:
        for node in _shown(nodes):
            if isinstance(node, str):
                self._write_text(node, out, place)
            else:
                self._write_element(node, out, place)

    def _piece(self, element: Element, place: _Place) -> _Writer:
        """The content of an element, by itself."""
        piece = _Writer()
        self.write(element.children, piece, place)
        return piece

    def _write_text(self, data: str, out: _Writer, place: _Place) -> None:
        text = _WHITESPACE.sub(" ", data)
        words = text.strip(" ")
        if text.startswith(" "):
            out.space()
        if words:
            starts_line = out.is_at_line_start and not place.is_flat
            # With what follows it, by which an `&` at the end is told from one that begins a character reference.
            out.text(_escaped(text.lstrip(" "), place, starts_line=starts_line).rstrip(" "))
            if text.endswith(" "):
                out.space()

    def _write_element(self, element: Element, out: _Writer, place: _Place) -> None:
        tag = element.tag
        if tag in _BLOCKS:
            self._write_block(element, out, place)
        elif tag in _HEADINGS:
            self._write_heading(element, out, place)
        elif tag in _LISTS:
            self._write_list(element, out, place)
        elif tag in _MARKS:
            self._write_marked(element, out, place)
        elif tag in _CODE:
            self._write_code(element, out, place)
        elif writer := _WRITERS.get(tag):
            writer(self, element, out, place)
        else:
            out.is_beside_block = False
            self.write(element.children, out, place)
            out.is_beside_block = False

    # --- blocks ---

    def _apart(self, out: _Writer, place: _Place, *, in_item: bool = False) -> None:
        """Where a block begins or ends: an empty line, but for one on a line of others and most in a list's item."""
        out.is_beside_block = True
        if not place.is_flat and (in_item or not place.in_item):
            out.lines_apart(2)

    def _write_block(self, element: Element, out: _Writer, place: _Place) -> None:
        self._apart(out, place, in_item=element.tag == "p")
        inside = place if place.is_flat else replace(place, in_html=False)
        self.write(element.children, out, inside)
        self._apart(out, place)

    def _write_heading(self, element: Element, out: _Writer, place: _Place) -> None:
        if place.in_link or place.in_cell:
            # A heading of Markdown needs a line of its own.
            self._write_as_html(element, out, place)
            return
        self._apart(out, place, in_item=True)
        text = self._piece(element, replace(place, is_flat=True, in_html=False, in_heading=True)).markdown()
        # A `#` that ends the line would close the heading.
        text = re.sub(r"(?<= )(#+)$", r"\\\1", text)
        out.raw(f"{'#' * _HEADINGS[element.tag]} {text}".rstrip())
        self._apart(out, place, in_item=True)

    def _write_as_html(self, element: Element, out: _Writer, place: _Place) -> None:
        out.markup(f"<{element.tag}>")
        self.write(element.children, out, place)
        out.raw(f"</{element.tag}>")

    def _write_list(self, element: Element, out: _Writer, place: _Place) -> None:
        items = _members(element, ("li",))
        if place.in_cell:
            out.raw(f"<{element.tag}>")
            for item in items:
                self._write_as_html(item, out, place)
            out.raw(f"</{element.tag}>")
            return
        if place.is_flat:
            for item in items:
                self._write_block(item, out, place)
            return
        out.lines_apart(1 if place.in_item else 2)
        is_ordered = element.tag == "ol"
        first, second = (".", ")") if is_ordered else ("-", "*")
        marker = second if out.list_marker == first else first
        start = element.attributes.get("start", "")
        inside = replace(place, in_item=True, in_html=False)
        for number, item in enumerate(items, start=int(start) if start.isdecimal() else 1):
            bullet = f"{number}{marker} " if is_ordered else f"{marker} "
            out.lines_apart(1)
            out.raw(_indented(self._piece(item, inside).markdown(), " " * len(bullet), bullet))
        self._apart(out, place)
        out.list_marker = marker

    def _write_quote(self, element: Element, out: _Writer, place: _Place) -> None:
        if place.is_flat:
            self._write_block(element, out, place)
            return
        out.lines_apart(1 if place.in_item else 2)
        quote = self._piece(element, replace(place, in_item=False, in_quote=True, in_html=False)).markdown()
        if quote:
            out.raw("\n".join(f"> {line}" if line else ">" for line in quote.split("\n")))
        self._apart(out, place, in_item=True)

    def _write_preformatted(self, element: Element, out: _Writer, place: _Place) -> None:
        code = element.text().removeprefix("\n")
        if place.is_flat:
            self._write_code(element, out, place)
            return
        classes = " ".join(node.attributes.get("class", "") for node in (element, *element.descendants()))
        language = _LANGUAGE_CLASS.search(classes)
        fence = _fence_of(code, "`", 3)
        self._apart(out, place, in_item=True)
        out.raw(f"{fence}{language[1] if language else ''}\n{code}\n{fence}")
        self._apart(out, place, in_item=True)

    def _write_rule(self, _element: Element, out: _Writer, place: _Place) -> None:
        if place.is_flat:
            out.raw("<hr>")
            return
        self._apart(out, place, in_item=True)
        out.raw("---")
        self._apart(out, place, in_item=True)

    def _write_table(self, element: Element, out: _Writer, place: _Place) -> None:
        if place.is_flat:
            self._write_block(element, out, place)
            return
        if caption := next(_members(element, ("caption",)), None):
            self._write_block(caption, out, place)
        inside = _Place(is_flat=True, in_cell=True)
        rows: list[str] = []
        for row in _members(element, ("tr",), frozenset(("table",))):
            cells: list[str] = []
            rules: list[str] = []
            for cell in _members(row, ("td", "th"), frozenset(("table",))):
                span = cell.attributes.get("colspan", "")
                further = min(int(span), 64) - 1 if span.isdecimal() else 0
                cells += [self._piece(cell, inside).markdown(), *[""] * further]
                align = cell.attributes.get("align", "").lower()
                rules.append({"left": ":---", "center": ":---:", "right": "---:"}.get(align, "---"))
                rules += ["---"] * further
            if cells:
                rows.append(f"| {' | '.join(cells)} |")
                # Markdown knows no table without a header: the first row is it.
                rows += [f"| {' | '.join(rules)} |"] if len(rows) == 1 else []
        if rows:
            self._apart(out, place, in_item=True)
            out.raw("\n".join(rows))
        self._apart(out, place)

    # --- what Markdown has no form for ---

    def _write_terms(self, element: Element, out: _Writer, place: _Place) -> None:
        self._apart(out, place)
        out.raw("<dl>")
        out.lines_apart(1)
        self.write((child for child in element.children if isinstance(child, Element)), out, place)
        out.raw("</dl>")
        self._apart(out, place)

    def _write_term(self, element: Element, out: _Writer, place: _Place) -> None:
        """A term of a `<dl>` or its description."""
        is_flat = place.is_flat or element.tag == "dt"
        self._write_as_html(element, out, replace(place, is_flat=is_flat, in_html=True))
        out.lines_apart(1)

    def _write_details(self, element: Element, out: _Writer, place: _Place) -> None:
        self._apart(out, place)
        out.raw("<details>")
        self._apart(out, place)
        self.write(element.children, out, replace(place, in_html=True))
        out.raw("</details>")
        self._apart(out, place, in_item=True)

    def _write_summary(self, element: Element, out: _Writer, place: _Place) -> None:
        self._write_as_html(element, out, place)
        self._apart(out, place, in_item=True)

    def _write_caption(self, element: Element, out: _Writer, place: _Place) -> None:
        caption = self._piece(element, replace(place, is_flat=True)).markdown()
        self._apart(out, place, in_item=True)
        if caption:
            out.raw(f"*{caption}*")
        self._apart(out, place, in_item=True)

    # --- inline ---

    def _write_break(self, _element: Element, out: _Writer, place: _Place) -> None:
        if place.in_html or place.in_heading or place.in_cell:
            out.raw("<br>")
        else:
            out.line_break("  \n")

    def _write_marked(self, element: Element, out: _Writer, place: _Place) -> None:
        mark = _MARKS[element.tag]
        if mark[0] in place.marks:
            self.write(element.children, out, place)
            return
        piece = self._piece(element, replace(place, is_flat=True, marks=place.marks | {mark[0]}))
        self._put_piece(piece, out, partial(out.marked, mark), piece.markdown())

    def _write_code(self, element: Element, out: _Writer, place: _Place) -> None:
        code = _WHITESPACE.sub(" ", element.text()).strip(" ")
        if not code:
            return
        if place.in_html:
            out.raw(f"<code>{escape_html(code, quote=False)}</code>")
            return
        ticks = _fence_of(code, "`", 1)
        padding = " " if code.startswith("`") or code.endswith("`") else ""
        written = code.replace("|", "\\|") if place.in_cell else code
        is_apart = place.in_item and element.tag == "code"
        out.code(f"{ticks}{padding}{written}{padding}{ticks}", is_apart=is_apart)

    def _write_link(self, element: Element, out: _Writer, place: _Place) -> None:
        href = element.attributes.get("href", "").strip()
        is_link = "href" in element.attributes and href != "#" and not _SCRIPT.match(href)
        inside = replace(place, is_flat=True, in_link=is_link or place.in_link)
        piece = self._piece(element, inside)
        title = element.attributes.get("title", "")
        label = title or element.attributes.get("aria-label", "")
        if label and not _has_text(element):
            self._write_text(label, piece, inside)
        text = piece.markdown()
        url = self._resolved(href)
        if not is_link:
            self._put_piece(piece, out, out.text, text)
        elif text == url or (href.startswith("#") and (place.in_heading or href[1:] not in self._anchors)):
            # It says where it leads, is a heading's link to itself, or leads to what Markdown has no name for.
            self._put_piece(piece, out, partial(out.markup, opening="["), text)
        elif place.in_html:
            self._put_piece(piece, out, out.raw, f'<a href="{escape_html(url)}">{text}</a>')
        else:
            # A title that only repeats the text says nothing.
            resource = _resource(url, "" if text.endswith(title) else title)
            self._put_piece(piece, out, out.markup, f"[{text}]{resource}")

    def _write_image(self, element: Element, out: _Writer, _place: _Place) -> None:
        alt = _WHITESPACE.sub(" ", element.attributes.get("alt", "")).strip()
        if not alt:
            return
        source = element.attributes.get("src", "").strip()
        url = "" if source.startswith("data:") else self._resolved(source)
        description = re.sub(r"([\\\[\]*_`~])", r"\\\1", alt)
        out.markup(f"![{description}]{_resource(url, element.attributes.get('title', ''))}")

    def _put_piece(self, piece: _Writer, out: _Writer, put: Callable[[str], None], markdown: str) -> None:
        """Writes an inline element, unless there is nothing in it, with the spaces at its edges outside of it."""
        out.is_beside_block = False
        if piece.starts_with_space:
            out.space()
        if piece.markdown().strip():
            put(markdown)
        if piece.owes_space:
            out.space()

    def _resolved(self, url: str) -> str:
        """The address without what tracks a visitor. A page read on its own has none to resolve a path against."""
        if not url or url.startswith("#"):
            return url
        absolute = url if _SCHEME.match(url) else urljoin(f"{self._origin}/", url)
        address, hash_, fragment = absolute.partition("#")
        path, question, query = address.partition("?")
        kept = "&".join(part for part in query.split("&") if not _TRACKING_PARAMETER.match(part))
        return f"{path}{question if kept else ''}{kept}{hash_}{fragment}"


_WRITERS: Final[dict[str, Callable[[_Converter, Element, _Writer, _Place], None]]] = {
    "a": _Converter._write_link,
    "img": _Converter._write_image,
    "br": _Converter._write_break,
    "hr": _Converter._write_rule,
    "pre": _Converter._write_preformatted,
    "blockquote": _Converter._write_quote,
    "table": _Converter._write_table,
    "dl": _Converter._write_terms,
    "dt": _Converter._write_term,
    "dd": _Converter._write_term,
    "details": _Converter._write_details,
    "summary": _Converter._write_summary,
    "figcaption": _Converter._write_caption,
}


def element_markdown(element: Element, origin: str) -> str:
    """The content of `element` as Markdown, its addresses absolute on `origin`."""
    anchors = frozenset(heading_anchor(node.text()) for node in element.descendants() if node.tag in _HEADINGS)
    out = _Writer()
    _Converter(origin, anchors).write(element.children, out, _Place())
    return out.markdown()
