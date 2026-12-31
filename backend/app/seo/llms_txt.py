"""`/llms.txt`: the index of the platform storefront's pages for agents, each by the address of its `.md` twin."""

from collections.abc import Iterable
from typing import Final

from app.seo.markdown_paths import markdown_path
from app.seo.site import Site

# The most characters one file has: what an agent reads in one go. A longer index is split into files of its own.
_MAX_CHARACTERS: Final = 80_000
_PAGES_FILE: Final = "/llms/_pages.txt"


def _header(site: Site) -> str:
    """What every file of the index opens with."""
    # A line of the format holds one of these, so a line break in the merchant's text becomes a space.
    parts = [f"# {' '.join(site.name.split())}"]
    if description := " ".join(site.description.split()):
        parts.append(f"> {description}")
    return "\n\n".join([*parts, f"Canonical Origin: {site.url}/"])


def _resources(site: Site) -> str:
    return "\n".join(
        [
            "## LLM Resources",
            "",
            f"- [sitemap.xml]({site.url}/sitemap.xml): XML sitemap for search engines and crawlers.",
            f"- [robots.txt]({site.url}/robots.txt): Crawler rules and permissions.",
        ]
    )


def _page_list(header: str, lines: Iterable[str]) -> str:
    return f"{header}\n\n## Pages\n\n{'\n'.join(lines)}\n"


def _chunks(lines: list[str], room: int) -> list[list[str]]:
    """The lines in runs of at most `room` characters, line breaks counted."""
    chunks: list[list[str]] = [[]]
    used = 0
    for line in lines:
        if chunks[-1] and used + len(line) + 1 > room:
            chunks.append([])
            used = 0
        chunks[-1].append(line)
        used += len(line) + 1
    return chunks


def _split_list(site: Site, lines: list[str]) -> dict[str, str]:
    """The files of a list too long for `/llms.txt`: `/llms/_pages.txt`, or an index there of the files that hold it."""
    header = _header(site)
    files: dict[str, str] = {}
    level = 0
    while len(body := _page_list(header, lines)) > _MAX_CHARACTERS:
        chunks = _chunks(lines, _MAX_CHARACTERS - len(_page_list(header, [])))
        lines = []
        for number, chunk in enumerate(chunks, start=1):
            path = f"/llms/_pages-{level}-{number}.txt"
            files[path] = _page_list(header, chunk)
            lines.append(f"- [Pages {number}]({site.url}{path})")
        level += 1
    return files | {_PAGES_FILE: body}


def llms_txt_files(site: Site, locations: Iterable[str]) -> dict[str, str]:
    """The index by path, `/llms.txt` first of all: every page is in one file, and every file is reachable from it.

    `locations` are the addresses of the store's sitemap.
    """
    routes = sorted(location.removeprefix(site.url) or "/" for location in locations)
    lines = [f"- [{route}]({site.url}{markdown_path(route)})" for route in routes]
    header = f"{_header(site)}\n\n{_resources(site)}"
    whole = _page_list(header, lines)
    if len(whole) <= _MAX_CHARACTERS:
        return {"/llms.txt": whole}
    return {"/llms.txt": _page_list(header, [f"- [Pages]({site.url}{_PAGES_FILE})"])} | _split_list(site, lines)
