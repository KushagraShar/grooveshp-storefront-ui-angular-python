"""A page's `.md` twin by its address, and back."""

import re
from typing import Final

_RESERVED: Final = re.compile(r"/(?:api(?:/|$)|_)")
# An extension starts with a letter: the `.2` of `/v1.2` does not, so that address names a page.
_FILE_EXTENSION: Final = re.compile(r"\.[a-z][a-z\d]*$", re.IGNORECASE)


def has_markdown_twin(path: str) -> bool:
    """Whether `path` names a page: neither an endpoint nor a file such as `/rss.xml`."""
    return not _RESERVED.match(path) and not _FILE_EXTENSION.search(path.rstrip("/").rpartition("/")[2])


def markdown_path(path: str) -> str:
    """The address of the page's twin: `/products.md`, and `/index.md` for the home page."""
    return f"{path.rstrip('/') or '/index'}.md"


def page_path_of(path: str) -> str:
    """The page a twin's address is of. `/index.md` and `/en/index.md` are the home page's, in either language."""
    page = path.removesuffix(".md")
    return page.removesuffix("/index") or "/"
