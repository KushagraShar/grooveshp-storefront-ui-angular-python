"""The pages of a store its sitemap lists: only addresses that answer 200 and are their own canonical.

What a page of the store decides for itself (a feature that is off, a text nobody published, a language it is not
written in) is decided here by the same tables, so a sitemap never advertises a page that answers 404.
"""

import asyncio
from collections.abc import Awaitable, Collection, Mapping
from dataclasses import dataclass, replace
from typing import Any, Final

from app.core.api import create_cached_fetcher
from app.core.context import RequestContext
from app.core.locale import request_locale
from app.core.log import log
from app.core.tenant_setting import published_content_locales_for_host, published_pages_for_host
from app.seo.listed_locales import listed_post_locales
from app.seo.sitemap_document import ChangeFrequency, SitemapImage, SitemapPage
from app.settings import get_settings
from app.shared.i18n.locales import DEFAULT_LOCALE
from app.shared.i18n.tenant_locales import tenant_allowed_locales
from app.shared.utils.custom_page_slug import is_custom_page_slug
from app.shared.utils.entity_paths import (
    blog_category_path,
    blog_post_path,
    category_path,
    content_page_path,
    product_path,
)
from app.shared.utils.gated_routes import blocked_feature_paths
from app.shared.utils.html import html_to_plain_text
from app.shared.utils.legal_pages import LEGAL_ROUTE_BY_SLUG
from app.shared.utils.media_stream import (
    SEARCH_IMAGE_VARIANT,
    build_media_stream_image_url,
    media_stream_base_url,
)
from app.shared.utils.static_layout_routes import STATIC_LAYOUT_ROUTES
from app.shared.utils.store_feature import store_feature_on
from app.shared.utils.translations import translated_locales

# The storefront's own pages that a search engine may list, on a store that has them all.
_OWN_ROUTES: Final = (
    "/",
    "/about",
    "/blog",
    "/blog/categories",
    "/contact",
    "/loyalty-program",
    "/offers",
    "/products",
    "/vision",
    *LEGAL_ROUTE_BY_SLUG.values(),
)
_SLUG_BY_LEGAL_ROUTE: Final = {route: slug for slug, route in LEGAL_ROUTE_BY_SLUG.items()}
# The routes that answer 404 until the store publishes their page.
_PAGE_TYPE_BY_ROUTE: Final = {
    template.path: page_type for page_type, template in STATIC_LAYOUT_ROUTES.items() if template.requires_layout
}

# The most of a description that captions a product's picture: the file stays lean.
_CAPTION_CHARACTERS: Final = 160


def _listed(record: Mapping[str, Any], locales: Collection[str]) -> dict[str, Any]:
    """What an entry says of a record: where it is, when it changed and the languages it is listed in."""
    return {name: record[name] for name in ("id", "slug", "updatedAt")} | {"locales": list(locales)}


def _listed_post(post: dict[str, Any], _locale: str) -> dict[str, Any]:
    # With no title where its text is, it is listed where the text is: the address its page calls canonical.
    return _listed(post, listed_post_locales(post) or post["translatedLocales"])


def _listed_category(category: dict[str, Any], _locale: str) -> dict[str, Any]:
    return _listed(category, translated_locales(category["translations"], "name"))


def _listed_product(product: dict[str, Any], _locale: str) -> dict[str, Any]:
    listed = _listed(product, translated_locales(product["translations"], "name"))
    if product.get("mainImagePath"):
        listed["picture"] = product["mainImagePath"]
        listed["texts"] = {
            locale: {
                "name": (translation or {}).get("name"),
                "caption": html_to_plain_text((translation or {}).get("description") or "")[:_CAPTION_CHARACTERS],
            }
            for locale, translation in product["translations"].items()
        }
    return listed


def _listed_text(page: dict[str, Any], _locale: str) -> dict[str, Any]:
    return {"slug": page["slug"], "updatedAt": page["updatedAt"], "locales": page["translatedLocales"]}


# Of a record only what its entry says is kept. Served stale through an outage of Django (`swr`), or a rebuild of the
# sitemap during one would drop the store's pages; what is fresh comes from Django's purge of these names, its
# `sitemap_seo` surface.
_HOUR: Final = 60 * 60
_posts = create_cached_fetcher("sitemap:blog-posts", _HOUR, True, _listed_post)
_blog_categories = create_cached_fetcher("sitemap:blog-categories", _HOUR, True, _listed_category)
_products = create_cached_fetcher("sitemap:products", _HOUR, True, _listed_product)
_product_categories = create_cached_fetcher("sitemap:product-categories", _HOUR, True, _listed_category)
_texts = create_cached_fetcher("sitemap:content-pages", _HOUR, True, _listed_text)


@dataclass(frozen=True, slots=True)
class StorePages:
    pages: list[SitemapPage]
    # Whether every read succeeded. A page of the store may be missing where one did not.
    is_complete: bool


@dataclass(frozen=True, slots=True)
class _Records:
    posts: list[dict[str, Any]] | None
    blog_categories: list[dict[str, Any]] | None
    products: list[dict[str, Any]] | None
    product_categories: list[dict[str, Any]] | None
    texts: list[dict[str, Any]] | None
    # The store's published pages, and its published texts with the languages each is written in.
    layouts: list[dict[str, Any]] | None
    text_locales: dict[str, set[str]] | None

    @property
    def is_complete(self) -> bool:
        return all(getattr(self, name) is not None for name in self.__slots__)


async def _settled(host: str, read: Awaitable[list[dict[str, Any]]]) -> list[dict[str, Any]] | None:
    try:
        return await read
    except Exception as error:
        log.warn("sitemap", "Sitemap read failed; its URLs are left out", host=host, error=str(error))
        return None


async def _nothing() -> list[dict[str, Any]]:
    return []


async def _read_records(ctx: RequestContext, tenant: Mapping[str, Any]) -> _Records:
    """Everything the store lists, read at once. A switched-off feature is not read: Django refuses its lists."""
    host, locale, api = ctx.tenant_host, request_locale(ctx), get_settings().api_base_url
    has_blog, has_catalogue = store_feature_on(tenant, "blog"), store_feature_on(tenant, "catalogue")

    def read(fetcher: Any, resource: str, is_on: bool = True) -> Awaitable[list[dict[str, Any]] | None]:
        url = f"{api}/{resource}?languageCode={locale}"
        return _settled(host, fetcher(host, locale, url)) if is_on else _nothing()

    (posts, blog_categories, products, product_categories, texts), layouts, text_locales = await asyncio.gather(
        asyncio.gather(
            read(_posts, "blog/post", has_blog),
            read(_blog_categories, "blog/category", has_blog),
            read(_products, "product", has_catalogue),
            read(_product_categories, "product/category", has_catalogue),
            read(_texts, "content-page"),
        ),
        published_pages_for_host(host),
        published_content_locales_for_host(host),
    )
    return _Records(posts, blog_categories, products, product_categories, texts, layouts, text_locales)


def _own_pages(tenant: Mapping[str, Any], records: _Records, served: list[str]) -> list[SitemapPage]:
    """The storefront's own pages that this store has.

    A legal route renders the store's text: it is canonical only in the languages the text is written in. Elsewhere the
    page shows it in the language it exists in, with a canonical link to that one.
    """
    blocked = blocked_feature_paths(tenant)
    published = {layout["key"] for layout in records.layouts or []}
    text_locales = records.text_locales or {}
    pages = []
    for route in _OWN_ROUTES:
        page_type = _PAGE_TYPE_BY_ROUTE.get(route)
        if route in blocked or (page_type and page_type not in published):
            continue
        slug = _SLUG_BY_LEGAL_ROUTE.get(route)
        locales = [locale for locale in served if locale in text_locales.get(slug, ())] if slug else served
        pages.append(SitemapPage(route=route, locales=locales))
    return pages


def _product_images(product: Mapping[str, Any], media_base: str) -> dict[str, SitemapImage]:
    """The product's picture with what each of its languages says of it.

    A language without a name of its own gets the first there is, so the title is never empty.
    """
    if "picture" not in product:
        return {}
    texts: Mapping[str, Mapping[str, str | None]] = product["texts"]
    address = build_media_stream_image_url(media_base, product["picture"], SEARCH_IMAGE_VARIANT)
    any_name = next((text["name"] for text in texts.values() if text["name"]), None)

    def image(text: Mapping[str, str | None]) -> SitemapImage:
        return SitemapImage(address, text.get("name") or any_name, text.get("caption"))

    return {locale: image(texts.get(locale, {})) for locale in {*product["locales"], DEFAULT_LOCALE}}


async def store_pages(ctx: RequestContext, tenant: Mapping[str, Any]) -> StorePages:
    """The pages of a store its sitemap lists, and whether all of them could be read."""
    records = await _read_records(ctx, tenant)
    served: list[str] = list(tenant_allowed_locales(tenant))
    text_locales = records.text_locales or {}
    media_base = media_stream_base_url(tenant.get("assetsDomain"), get_settings().public_media_stream_path)

    def page(
        route: str, record: Mapping[str, Any], frequency: ChangeFrequency, priority: float, locales: Collection[str]
    ) -> SitemapPage:
        return SitemapPage(
            route=route,
            locales=locales,
            changed_at=record["updatedAt"],
            frequency=frequency,
            priority=priority,
        )

    def written_in(record: Mapping[str, Any]) -> list[str]:
        """The languages the store serves and the record is written in.

        A record written in none of them is shown in the default one, where that is served, and its page names itself.
        """
        found = [locale for locale in served if locale in record["locales"]]
        return found or [locale for locale in (DEFAULT_LOCALE,) if locale in served]

    pages = _own_pages(tenant, records, served)
    for category in records.blog_categories or []:
        route = blog_category_path(category["id"], category["slug"])
        pages.append(page(route, category, "weekly", 0.5, written_in(category)))
    for post in records.posts or []:
        pages.append(page(blog_post_path(post["id"], post["slug"]), post, "daily", 0.8, written_in(post)))
    for category in records.product_categories or []:
        route = category_path(category["id"], category["slug"])
        pages.append(page(route, category, "weekly", 0.6, written_in(category)))
    for text in records.texts or []:
        # A legal text is listed at its own route, which its address here would only redirect to.
        if text["slug"] not in LEGAL_ROUTE_BY_SLUG:
            locales = [locale for locale in written_in(text) if locale in text_locales.get(text["slug"], ())]
            pages.append(page(content_page_path(text["slug"]), text, "monthly", 0.4, locales))
    for layout in records.layouts or []:
        if is_custom_page_slug(layout["key"]):
            pages.append(page(f"/{layout['key']}", layout, "weekly", 0.7, served))
    for product in records.products or []:
        listed = page(product_path(product["id"], product["slug"]), product, "daily", 0.9, written_in(product))
        pages.append(replace(listed, images=_product_images(product, media_base)))
    return StorePages(pages, records.is_complete)
