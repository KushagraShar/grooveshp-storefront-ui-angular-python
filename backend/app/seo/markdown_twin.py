"""A page as Markdown for an agent: the page's facts, a way to the index of the store, its content and its data."""

import json
import re
from collections.abc import Iterator
from typing import Any, Final

from app.seo.html_to_markdown import element_markdown
from app.seo.html_tree import Element, parse_html
from app.seo.markdown_paths import has_markdown_twin, markdown_path

# What the front matter repeats of a page's `<meta>`s, besides its description.
_META_FIELDS: Final = frozenset(
    (
        *("keywords", "author", "date", "og:title", "og:description", "twitter:title", "twitter:description"),
        *("og:image", "og:image:url", "og:image:secure_url", "og:image:type", "og:image:width", "og:image:height"),
        *("og:image:alt", "twitter:image", "twitter:image:src", "twitter:image:alt"),
    )
)
_UPDATED_FIELDS: Final = frozenset(
    ("article:modified_time", "og:updated_time", "last-modified", "lastmod", "updated"),
)
_PLAIN_WORD: Final = re.compile(r"[^\W\d_][^\s:#\"\\]*")
_YAML_WORDS: Final = frozenset(("true", "false", "yes", "no", "on", "off", "null", "y", "n"))
# The most structured data a twin carries: past it a page is data and no longer a text to read.
_DATA_MAX_BLOCKS: Final = 16
_DATA_MAX_BYTES: Final = 65_536


def _yaml_text(value: str) -> str:
    """A value of the front matter, quoted unless it is a word YAML reads as nothing else."""
    if _PLAIN_WORD.fullmatch(value) and value.lower() not in _YAML_WORDS:
        return value
    return '"{}"'.format(value.replace("\n", " ").replace("\\", "\\\\").replace('"', '\\"'))


def _front_matter(fields: dict[str, str], meta: dict[str, str] | None = None) -> str:
    lines = [f"{name}: {_yaml_text(value)}" for name, value in fields.items() if value]
    if meta:
        lines.append("meta:")
        for name, value in sorted(meta.items()):
            lines.append(f"  {f'"{name}"' if ':' in name else name}: {_yaml_text(value)}")
    return "\n".join(["---", *lines, "---", ""])


def _metas(document: Element) -> Iterator[tuple[str, str]]:
    """The name and content of every `<meta>` that has both."""
    for element in document.descendants():
        if element.tag == "meta":
            name = element.attributes.get("property") or element.attributes.get("name")
            content = element.attributes.get("content")
            if name and content:
                yield name, content


def _is_data(value: Any) -> bool:
    return isinstance(value, dict) or (isinstance(value, list) and all(isinstance(item, dict) for item in value))


def _structured_data(document: Element) -> Iterator[str]:
    """The page's JSON-LD, each script as a block of code."""
    blocks = 0
    room = _DATA_MAX_BYTES
    for element in document.descendants():
        if element.tag != "script" or element.attributes.get("type", "").strip().lower() != "application/ld+json":
            continue
        data = element.text().strip()
        try:
            if not _is_data(json.loads(data)):
                continue
        except ValueError:
            # The page is whole without it.
            continue
        # Prose loses its no-break spaces, a value must not.
        block = f"```json\n{data.replace('\u00a0', '\\u00a0')}\n```"
        size = len(block.encode()) + 2
        if blocks < _DATA_MAX_BLOCKS and size <= room:
            blocks += 1
            room -= size
            yield block


def markdown_twin(html: str, origin: str, path: str) -> str | None:
    """The twin of the page at `path` of the store at `origin`, from its HTML. None for one that was not rendered."""
    document = parse_html(html)
    main = document.first("main")
    if main is None:
        return None
    metas = list(_metas(document))
    title = document.first("title")
    front_matter = _front_matter(
        {
            "title": title.text().strip() if title else "",
            "description": dict(metas).get("description", ""),
            "canonical_url": f"{origin}{path}",
            "last_updated": next((content for name, content in metas if name in _UPDATED_FIELDS), ""),
        },
        {name: content for name, content in metas if name in _META_FIELDS},
    )
    index = f"> Index of every page on this site: [llms.txt]({origin}/llms.txt)"
    content = element_markdown(main, origin)
    return "\n\n".join(
        part.replace("\u00a0", " ") for part in (f"{front_matter}\n{index}", content, *_structured_data(document))
    )


def missing_page_markdown(origin: str, path: str) -> str:
    """What an agent that asked for a page the store does not have reads instead: where to look."""
    front_matter = _front_matter(
        {
            "title": "Page not found",
            "description": f"No content is available at {path}.",
            "canonical_url": f"{origin}{path}",
        }
    )
    return f"""{front_matter}
# Page not found

No content is available at `{path}`.

Try one of these resources:

- [Sitemap]({origin}/sitemap.xml)
- [llms.txt]({origin}/llms.txt)
"""


def twin_location(location: str, origin: str) -> str:
    """Where a redirect to `location` leads an agent: to the twin of the page, unless it leaves the store."""
    is_absolute = location.startswith(f"{origin}/")
    address = location.removeprefix(origin) if is_absolute else location
    if not address.startswith("/") or address.startswith("//"):
        return location
    before_hash, hash_, fragment = address.partition("#")
    path, question, query = before_hash.partition("?")
    if not has_markdown_twin(path):
        return location
    return f"{origin if is_absolute else ''}{markdown_path(path)}{question}{query}{hash_}{fragment}"
