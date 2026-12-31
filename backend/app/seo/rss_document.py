"""An RSS 2.0 feed as XML, with the elements feed readers and shopping agents know beside its own."""

from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from email.utils import format_datetime
from typing import Final

from app.shared.utils.xml import escape_xml

_NAMESPACES: Final = {
    "xmlns:dc": "http://purl.org/dc/elements/1.1/",
    "xmlns:content": "http://purl.org/rss/1.0/modules/content/",
    "xmlns:atom": "http://www.w3.org/2005/Atom",
    "version": "2.0",
    "xmlns:media": "http://search.yahoo.com/mrss/",
    "xmlns:product": "http://www.buy.com/rss/module/productV2/",
}
_GENERATOR: Final = "RSS for Node"
_INDENT: Final = "    "


@dataclass(frozen=True, slots=True)
class Element:
    """One element: other elements, or text as it goes into the file. Without either it closes itself."""

    name: str
    content: "str | Sequence[Element] | None" = None
    attributes: Mapping[str, str] = field(default_factory=dict)


def text_element(name: str, text: str | None, **attributes: str) -> Element:
    return Element(name, None if text is None else escape_xml(text), attributes)


def html_element(name: str, html: str) -> Element:
    """Text that may hold markup, as CDATA; `]]>` in it would end the section."""
    return Element(name, f"<![CDATA[{html.replace(']]>', ']]]]><![CDATA[>')}]]>")


@dataclass(frozen=True, slots=True, kw_only=True)
class FeedImage:
    url: str
    # The type of the rendition the address serves, not of the upload.
    type: str


@dataclass(frozen=True, slots=True, kw_only=True)
class FeedItem:
    title: str
    url: str
    guid: str
    description: str
    date: datetime
    categories: Sequence[str]
    image: FeedImage | None
    # What the item says besides, in namespaces of its own.
    extra: Sequence[Element]


@dataclass(frozen=True, slots=True, kw_only=True)
class Feed:
    title: str
    description: str
    site_url: str
    feed_url: str
    language: str
    logo_url: str | None
    ttl_minutes: int
    items: Sequence[FeedItem]


def _gmt(moment: datetime) -> str:
    return format_datetime(moment.astimezone(UTC), usegmt=True)


def _item(item: FeedItem) -> Element:
    parts = [html_element("title", item.title)]
    if item.description:
        parts.append(html_element("description", item.description))
    parts += [
        text_element("link", item.url),
        text_element("guid", item.guid, isPermaLink="false"),
        *(html_element("category", category) for category in item.categories),
        text_element("pubDate", _gmt(item.date)),
    ]
    if item.image:
        # The length is unknown without asking for the picture, and required.
        enclosure = {"url": item.image.url, "length": "0", "type": item.image.type}
        parts.append(Element("enclosure", attributes=enclosure))
    return Element("item", [*parts, *item.extra])


def _channel(feed: Feed) -> Element:
    now = _gmt(datetime.now(UTC))
    parts = [
        html_element("title", feed.title),
        html_element("description", feed.description or feed.title),
        text_element("link", feed.site_url),
    ]
    if feed.logo_url:
        about = [
            text_element("url", feed.logo_url),
            text_element("title", feed.title),
            text_element("link", feed.site_url),
        ]
        parts.append(Element("image", about))
    itself = {"href": feed.feed_url, "rel": "self", "type": "application/rss+xml"}
    parts += [
        text_element("generator", _GENERATOR),
        text_element("lastBuildDate", now),
        Element("atom:link", attributes=itself),
        text_element("pubDate", now),
        html_element("language", feed.language),
        text_element("ttl", str(feed.ttl_minutes)),
        *map(_item, feed.items),
    ]
    return Element("channel", parts)


def _lines(element: Element, indent: str = "") -> Iterator[str]:
    attributes = "".join(f' {name}="{escape_xml(value)}"' for name, value in element.attributes.items())
    opening = f"{indent}<{element.name}{attributes}"
    if element.content is None:
        yield f"{opening}/>"
    elif isinstance(element.content, str):
        yield f"{opening}>{element.content}</{element.name}>"
    else:
        yield f"{opening}>"
        for child in element.content:
            yield from _lines(child, indent + _INDENT)
        yield f"{indent}</{element.name}>"


def rss_xml(feed: Feed) -> str:
    document = Element("rss", [_channel(feed)], _NAMESPACES)
    return '<?xml version="1.0" encoding="UTF-8"?>' + "\n".join(_lines(document))
