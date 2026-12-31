"""The store's RSS feeds (`RSS_FEED_PATHS`): its blog and, with the catalogue, its products.

Every cached read is named `rss:<what>` and never served stale: two nested reads that served stale once left the feed
two builds behind Django, which on a feed few readers ask for was hours. Django's `sitemap_seo` surface purges
`nitro:functions:rss*` whenever a post, a product, a category or a text changes or goes live, so the lifetime here only
bounds a purge that did not arrive.
"""

import asyncio
import math
import re
from collections.abc import Awaitable, Callable, Iterable, Mapping
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from typing import Any, Final

from app.core.api import create_cached_fetcher, get_mime_type
from app.core.backend_fetch import backend_fetch_for
from app.core.cached_route import cached_function
from app.core.context import RequestContext
from app.core.locale import request_locale
from app.core.log import log
from app.core.parser import parse_data_as
from app.core.store_feature import event_store_feature
from app.core.tenant import is_platform_tenant_config, tenant_config_epoch
from app.schemas.django import BlogCategoryDetail, ListBlogPostFeedResponse, ProductCategoryDetail
from app.seo.rss_document import Element, Feed, FeedImage, FeedItem, html_element, rss_xml, text_element
from app.seo.site import site_of
from app.settings import get_settings
from app.shared.constants.feeds import RSS_FEED_PATHS, RssFeedKind
from app.shared.i18n.locale_from_path import localized_path
from app.shared.utils.entity_paths import blog_post_path, product_path
from app.shared.utils.html import escape_html_attribute
from app.shared.utils.iso_moment import iso_milliseconds
from app.shared.utils.media_stream import MediaStreamVariant, build_media_stream_image_url, media_stream_base_url
from app.shared.utils.number_text import number_text
from app.shared.utils.product_price import product_announcement, product_current_price

# How long a feed and its reads are kept when no purge reaches them.
RSS_CACHE_SECONDS: Final = 5 * 60

# The picture of every item. A post's is cropped where the store's blog covers are.
_IMAGE_VARIANT: Final = MediaStreamVariant(
    width=472,
    height=311,
    fit="cover",
    position="attention",
    background="transparent",
    trim_threshold=0,
    quality=100,
    format="webp",
)
_IMAGE_TYPE: Final = get_mime_type(f"image.{_IMAGE_VARIANT.format}")
_WORDS_PER_MINUTE: Final = 200


def _key(tenant_host: str, locale: str, url: str) -> str:
    return f"{tenant_host}:{locale}:{url}"


@cached_function("rss:blog-category", RSS_CACHE_SECONDS, _key, swr=False)
async def _read_blog_category(tenant_host: str, locale: str, url: str) -> dict[str, Any]:
    return parse_data_as(await backend_fetch_for(tenant_host, locale)(url), BlogCategoryDetail)


@cached_function("rss:product-category", RSS_CACHE_SECONDS, _key, swr=False)
async def _read_product_category(tenant_host: str, locale: str, url: str) -> dict[str, Any]:
    return parse_data_as(await backend_fetch_for(tenant_host, locale)(url), ProductCategoryDetail)


@cached_function("rss:blog-posts", RSS_CACHE_SECONDS, _key, swr=False)
async def _read_posts(tenant_host: str, locale: str, url: str) -> list[dict[str, Any]]:
    """The newest posts with their bodies, which the list a card is drawn from does not carry."""
    return parse_data_as(await backend_fetch_for(tenant_host, locale)(url), ListBlogPostFeedResponse)


def _in_language(translations: Mapping[str, Any] | None, locale: str) -> Mapping[str, Any] | None:
    """A record's texts in the feed's language, or in the first it has."""
    translations = translations or {}
    return translations.get(locale) or next(iter(translations.values()), None)


def _feed_product(product: dict[str, Any], locale: str) -> dict[str, Any]:
    """What an item says of a product: its texts in one language, of a record that holds them all."""
    kept = ("id", "uuid", "slug", "active", "category", "createdAt", "updatedAt", "mainImagePath", "pricePerUnit")
    texts, announcement = _in_language(product["translations"], locale), product_announcement(product)
    return {
        **{name: product.get(name) for name in (*kept, "stock", "reviewCount", "reviewAverage")},
        "price": product_current_price(product),
        "announcement": announcement and {"priorPrice": announcement.prior_price, "percent": announcement.percent},
        "translation": texts and {"name": texts.get("name"), "description": texts.get("description")},
    }


_read_products = create_cached_fetcher("rss:products", RSS_CACHE_SECONDS, False, _feed_product)


@dataclass(frozen=True, slots=True, kw_only=True)
class RssFeedSource:
    """What one feed is made from: the store, its language and its addresses."""

    kind: RssFeedKind
    tenant_host: str
    # The store's tenant-config epoch: a change of its settings (logo, asset host) moves it.
    epoch: str
    locale: str
    origin: str
    name: str
    description: str
    media_base: str
    currency: str
    # Where the store's blog covers are cropped.
    cover_position: str
    logo_url: str | None
    has_products: bool


def _feed_key(source: RssFeedSource) -> str:
    contents = "catalogue" if source.has_products else "blog"
    return (
        f"{source.tenant_host}:{source.locale}:{source.kind}:{source.currency}:{source.cover_position}:{contents}"
        f":e{source.epoch}"
    )


@cached_function("rss:feed", RSS_CACHE_SECONDS, _feed_key, swr=False)
async def _generate_rss_feed(source: RssFeedSource) -> str:
    api = get_settings().api_base_url

    async def products() -> list[dict[str, Any]]:
        # The blog feed never asks for them, and Django refuses the list of a store without the catalogue.
        if not source.has_products:
            return []
        return await _read_products(source.tenant_host, source.locale, f"{api}/product")

    posts, every_product = await asyncio.gather(
        _read_posts(source.tenant_host, source.locale, f"{api}/blog/post/feed"), products()
    )
    active_products = [product for product in every_product if product["active"] is not False]
    items = [*await _post_items(source, posts), *await _product_items(source, active_products)]
    home = "/blog" if source.kind == "blog" else "/"
    return rss_xml(
        Feed(
            title=source.name,
            description=source.description,
            site_url=(source.origin + localized_path(source.locale, home)).rstrip("/"),
            feed_url=source.origin + localized_path(source.locale, RSS_FEED_PATHS[source.kind]),
            language=source.locale,
            logo_url=source.logo_url,
            ttl_minutes=RSS_CACHE_SECONDS // 60,
            items=sorted(items, key=lambda item: item.date, reverse=True),
        )
    )


async def _category_names(
    source: RssFeedSource,
    category_ids: Iterable[int | None],
    read: Callable[[str, str, str], Awaitable[dict[str, Any]]],
    resource: str,
) -> dict[int, str]:
    """The names of the categories in the feed's language. One that cannot be read, or has none, is left out."""
    ids = [category_id for category_id in dict.fromkeys(category_ids) if category_id]
    urls = (f"{get_settings().api_base_url}/{resource}/{category_id}" for category_id in ids)
    answers = await asyncio.gather(
        *(read(source.tenant_host, source.locale, url) for url in urls), return_exceptions=True
    )
    names = {}
    for category_id, category in zip(ids, answers, strict=True):
        if isinstance(category, BaseException):
            continue
        translation = (category.get("translations") or {}).get(source.locale) or {}
        if name := translation.get("name"):
            names[category_id] = name
    return names


def _picture(source: RssFeedSource, path: str | None, variant: MediaStreamVariant) -> FeedImage | None:
    if not path:
        return None
    return FeedImage(url=build_media_stream_image_url(source.media_base, path, variant), type=_IMAGE_TYPE)


def _illustrated(description: str, image: FeedImage | None, alt: str) -> str:
    """An item's description, with its picture for the readers that show nothing else of it."""
    return f'<img src="{image.url}" alt="{escape_html_attribute(alt)}" />\n{description}' if image else description


def _media_content(image: FeedImage) -> Element:
    # No width or height: the variant is the box asked for, and the media service never enlarges a source.
    return Element("media:content", attributes={"url": image.url, "type": image.type, "medium": "image"})


def _changed(record: Mapping[str, Any]) -> Element:
    return text_element("atom:updated", iso_milliseconds(datetime.fromisoformat(record["updatedAt"])))


def _reading_time(body: str) -> str:
    minutes = math.floor(len(re.split(r"\s+", body)) / _WORDS_PER_MINUTE + 0.5)
    return f"{max(1, minutes)} min read"


async def _post_items(source: RssFeedSource, posts: list[dict[str, Any]]) -> list[FeedItem]:
    names = await _category_names(source, (post["category"] for post in posts), _read_blog_category, "blog/category")
    variant = replace(_IMAGE_VARIANT, position=source.cover_position)
    items = []
    for post in posts:
        texts = _in_language(post.get("translations"), source.locale)
        if not texts:
            log.warn("rss", f"Post with ID {post['id']} has no translations available.")
            continue
        body = texts.get("body") or ""
        image = _picture(source, post.get("mainImagePath"), variant)
        published_at = post.get("publishedAt") or post.get("createdAt")
        extra = [
            *([_media_content(image)] if image else []),
            text_element("media:title", texts.get("title", "")),
            text_element("media:description", texts.get("subtitle", "")),
            text_element("readingTime", _reading_time(body)),
            _changed(post),
            *([html_element("content:encoded", body)] if body else []),
        ]
        items.append(
            FeedItem(
                title=texts.get("title") or "Untitled Post",
                url=source.origin + localized_path(source.locale, blog_post_path(post["id"], post["slug"])),
                guid=post.get("uuid") or str(post["id"]),
                description=_illustrated(texts.get("subtitle") or "", image, texts.get("title") or ""),
                date=datetime.fromisoformat(published_at) if published_at else datetime.now(UTC),
                categories=[names[post["category"]]] if post["category"] in names else [],
                image=image,
                extra=extra,
            )
        )
    return items


def _prices(product: Mapping[str, Any], currency: str) -> tuple[list[Element], list[Element]]:
    """What the item says of the price, and of a reduction, which is announced only with its Omnibus prior price.

    The feed offers the product at a price, so the law asks for the price per unit in it too (Directive 98/6/EC art. 3).
    """
    price = [
        text_element("product:price", number_text(product["price"])),
        text_element("product:currency", currency),
    ]
    per_unit = product["pricePerUnit"]
    if per_unit:
        price.append(text_element("product:pricePerUnit", number_text(per_unit["amount"]), per=per_unit["per"]))
    announcement = product["announcement"]
    if not announcement:
        return price, []
    reduction = [
        text_element("product:discount", f"{number_text(announcement['percent'])}%"),
        text_element("product:originalPrice", number_text(announcement["priorPrice"])),
    ]
    if per_unit and per_unit.get("priorAmount") is not None:
        prior = number_text(per_unit["priorAmount"])
        reduction.append(text_element("product:originalPricePerUnit", prior, per=per_unit["per"]))
    return price, reduction


async def _product_items(source: RssFeedSource, products: list[dict[str, Any]]) -> list[FeedItem]:
    ids = (product["category"] for product in products)
    names = await _category_names(source, ids, _read_product_category, "product/category")
    items = []
    for product in products:
        texts, stock = product["translation"], product["stock"]
        if not texts:
            log.warn("rss", f"Product with ID {product['id']} has no translations available.")
            continue
        image = _picture(source, product["mainImagePath"], _IMAGE_VARIANT)
        name = texts["name"] or ""
        price, reduction = _prices(product, source.currency)
        extra = [
            _changed(product),
            *price,
            *([_media_content(image), text_element("media:title", name)] if image else []),
            *reduction,
        ]
        if stock is not None:
            extra.append(text_element("product:availability", "in stock" if stock > 0 else "out of stock"))
        if product["reviewCount"] > 0:
            extra.append(text_element("product:rating", number_text(product["reviewAverage"])))
            extra.append(text_element("product:reviewCount", number_text(product["reviewCount"])))
        items.append(
            FeedItem(
                title=name or f"Product #{product['id']}",
                url=source.origin + localized_path(source.locale, product_path(product["id"], product["slug"])),
                guid=f"product-{product['uuid'] or product['id']}",
                description=_illustrated(texts["description"] or name, image, name),
                date=datetime.fromisoformat(product["createdAt"]),
                categories=[names[product["category"]]] if product["category"] in names else [],
                image=image,
                extra=extra,
            )
        )
    return items


async def store_rss_feed(ctx: RequestContext, tenant: Mapping[str, Any], kind: RssFeedKind) -> str:
    """One feed of the request's store, in the language of its path."""
    site, settings = site_of(ctx, tenant), get_settings()
    platform_logo = f"{site.url}/screenshots/1024x593.png" if is_platform_tenant_config(tenant) else None
    return await _generate_rss_feed(
        RssFeedSource(
            kind=kind,
            tenant_host=ctx.tenant_host,
            epoch=tenant_config_epoch(ctx.tenant_host),
            locale=request_locale(ctx),
            origin=site.url,
            name=site.name,
            description=site.description,
            media_base=media_stream_base_url(tenant.get("assetsDomain"), settings.media_stream_path),
            currency=tenant.get("defaultCurrency") or "EUR",
            cover_position=tenant["blogCoverCropPosition"],
            logo_url=tenant.get("logoLightUrl") or platform_logo,
            has_products=kind == "store" and event_store_feature(ctx, "catalogue"),
        )
    )
