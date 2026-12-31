"""A sitemap as XML: which addresses a page of the store has, and how the file writes them."""

import re
from collections.abc import Collection, Iterable, Iterator, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime, time
from typing import Final, Literal

from app.shared.i18n.locale_from_path import localized_path
from app.shared.i18n.locales import DEFAULT_LOCALE, LOCALE_PROPERTIES, SUPPORTED_LOCALES
from app.shared.utils.xml import escape_xml

type ChangeFrequency = Literal["daily", "weekly", "monthly"]

_OPENING: Final = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<urlset xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"'
    ' xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"'
    ' xmlns:xhtml="http://www.w3.org/1999/xhtml"'
    ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
    ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"'
    ' xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9'
    " http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd"
    " http://www.google.com/schemas/sitemap-image/1.1"
    ' http://www.google.com/schemas/sitemap-image/1.1/sitemap-image.xsd"'
    ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
)


@dataclass(frozen=True, slots=True)
class SitemapImage:
    loc: str
    title: str | None = None
    caption: str | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class SitemapPage:
    """One page of the store, listed once in each of its languages."""

    # Without a locale prefix.
    route: str
    locales: Collection[str]
    changed_at: str | None = None
    frequency: ChangeFrequency | None = None
    priority: float | None = None
    # The page's picture, by language.
    images: Mapping[str, SitemapImage] = field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class SitemapEntry:
    """One address of a page."""

    page: SitemapPage
    locale: str
    loc: str
    # `(hreflang, address)` of the page in every language, this one too. Empty for a page in one language.
    alternates: tuple[tuple[str, str], ...]


def entries_of(page: SitemapPage, origin: str) -> Iterator[SitemapEntry]:
    """The page's addresses, each with its alternates: the languages by their tag, then `x-default`."""
    locales = [locale for locale in SUPPORTED_LOCALES if locale in page.locales]
    addresses = {locale: origin + localized_path(locale, page.route) for locale in locales}
    alternates: list[tuple[str, str]] = []
    if len(locales) > 1:
        alternates = [(LOCALE_PROPERTIES[locale]["language"], addresses[locale]) for locale in locales]
        if DEFAULT_LOCALE in addresses:
            alternates.append(("x-default", addresses[DEFAULT_LOCALE]))
    for locale in locales:
        yield SitemapEntry(page, locale, addresses[locale], tuple(alternates))


# The order ICU collates punctuation in, which comes before any digit, as digits come before letters.
_PUNCTUATION: Final = {character: rank for rank, character in enumerate("_-,;:!?.'\"()[]{}@*/\\&#%")}
_DIGITS_OR_CHARACTER: Final = re.compile(r"[0-9]+|.", re.DOTALL)


def _collation_weight(part: str) -> tuple[int, int, str]:
    if part in _PUNCTUATION:
        return 0, _PUNCTUATION[part], ""
    return (1, int(part), "") if part.isascii() and part.isdigit() else (2, 0, part.casefold())


def _reading_order(entry: SitemapEntry) -> tuple[int, list[tuple[int, int, str]], str]:
    """Shallow addresses first, then as a person sorts them: `/products/2` before `/products/10`."""
    weights = [_collation_weight(part) for part in _DIGITS_OR_CHARACTER.findall(entry.loc)]
    return entry.loc.count("/"), weights, entry.loc.swapcase()


def _w3c_date(moment: str) -> str:
    """A moment as Google reads it: in UTC, to the second, and a date alone at midnight."""
    changed = datetime.fromisoformat(moment).astimezone(UTC).replace(microsecond=0)
    return f"{changed:%Y-%m-%d}" if changed.time() == time() else f"{changed:%Y-%m-%dT%H:%M:%SZ}"


def _lines(entry: SitemapEntry) -> Iterator[str]:
    page = entry.page
    yield "    <url>"
    yield f"        <loc>{escape_xml(entry.loc)}</loc>"
    if page.changed_at:
        yield f"        <lastmod>{_w3c_date(page.changed_at)}</lastmod>"
    if page.frequency:
        yield f"        <changefreq>{page.frequency}</changefreq>"
    if page.priority is not None:
        yield f"        <priority>{page.priority:.1f}</priority>"
    for language, address in entry.alternates:
        yield f'        <xhtml:link rel="alternate" hreflang="{language}" href="{escape_xml(address)}" />'
    if image := page.images.get(entry.locale):
        yield "        <image:image>"
        yield f"            <image:loc>{escape_xml(image.loc)}</image:loc>"
        if image.title:
            yield f"            <image:title>{escape_xml(image.title)}</image:title>"
        if image.caption:
            yield f"            <image:caption>{escape_xml(image.caption)}</image:caption>"
        yield "        </image:image>"
    yield "    </url>"


def sorted_entries(pages: Iterable[SitemapPage], origin: str) -> list[SitemapEntry]:
    """Every address of the pages, once, in reading order."""
    entries = {entry.loc: entry for page in pages for entry in entries_of(page, origin)}
    return sorted(entries.values(), key=_reading_order)


def sitemap_xml(entries: Iterable[SitemapEntry]) -> str:
    return _OPENING + "".join(f"{line}\n" for entry in entries for line in _lines(entry)) + "</urlset>"
