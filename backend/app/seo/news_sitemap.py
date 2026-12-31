"""The store's Google News sitemap, in the format Google documents.

https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap

Its reads are not cached: the finished document is, and a second cache under it would let an article stay past its two
days for the sum of both.
"""

from collections.abc import Mapping
from datetime import UTC, datetime, timedelta
from typing import Any, Final

from app.core.api import DATA_MAX_PAGE_SIZE
from app.core.backend_fetch import backend_fetch
from app.core.context import RequestContext
from app.core.parser import parse_data_as
from app.schemas.django import ListBlogPostResponse
from app.seo.listed_locales import listed_post_locales
from app.seo.site import store_origin
from app.settings import get_settings
from app.shared.i18n.locale_from_path import localized_path
from app.shared.i18n.tenant_locales import tenant_allowed_locales
from app.shared.utils.entity_paths import blog_post_path
from app.shared.utils.html import escape_html_attribute
from app.shared.utils.iso_moment import iso_milliseconds
from app.shared.utils.store_site_name import store_site_name
from app.shared.utils.xml import without_invalid_xml

# Google reads only the articles of the last two days, and no more than this many entries of one file.
_NEWS_WINDOW: Final = timedelta(days=2)
NEWS_SITEMAP_MAX_ENTRIES: Final = 1000

_ENTRY: Final = """\
  <url>
    <loc>{loc}</loc>
    <news:news>
      <news:publication>
        <news:name>{publication}</news:name>
        <news:language>{language}</news:language>
      </news:publication>
      <news:publication_date>{published_at}</news:publication_date>
      <news:title>{title}</news:title>
    </news:news>
  </url>
"""


def _xml_text(text: str) -> str:
    return escape_html_attribute(without_invalid_xml(text))


async def news_sitemap_xml(ctx: RequestContext, tenant: Mapping[str, Any]) -> str:
    """One entry per article of the last two days and per language it is written in and the store serves, newest first.

    An empty list when there is none, which Google accepts. A read that fails raises, so no list is ever cut short.
    """
    client, origin = backend_fetch(ctx), store_origin(ctx)
    published_after = iso_milliseconds(datetime.now(UTC) - _NEWS_WINDOW)
    publication, served = _xml_text(store_site_name(tenant)), tenant_allowed_locales(tenant)

    entries: list[str] = []
    page, has_more = 1, True
    while has_more and len(entries) < NEWS_SITEMAP_MAX_ENTRIES:
        query = {
            "publishedAfter": published_after,
            "currentlyPublished": True,
            "ordering": "-publishedAt",
            "pageSize": DATA_MAX_PAGE_SIZE,
            "page": page,
        }
        answer = await client(f"{get_settings().api_base_url}/blog/post", query=query)
        posts = parse_data_as(answer, ListBlogPostResponse)
        for post in posts["results"]:
            listed = listed_post_locales(post)
            entries += [
                _ENTRY.format(
                    loc=_xml_text(origin + localized_path(locale, blog_post_path(post["id"], post["slug"]))),
                    publication=publication,
                    language=locale,
                    published_at=post["publishedAt"],
                    title=_xml_text(post["translations"][locale]["title"]),
                )
                for locale in served
                if locale in listed
            ]
        page, has_more = page + 1, bool((posts.get("links") or {}).get("next"))

    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
        ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'
        f"{''.join(entries[:NEWS_SITEMAP_MAX_ENTRIES])}</urlset>\n"
    )
