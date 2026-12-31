"""The store's RSS feeds: its posts and products, at addresses of its own, in the language of the feed's path."""

import re
from typing import Any

import httpx
import pytest

from app.schemas import django as schemas
from tests.commerce.samples import Json, page_of, sample
from tests.commerce.shop import Sent, Shop

ORIGIN = "https://shop.test"
MEDIA = "https://assets.shop.test/media_stream-image"
PICTURE = "472/311/cover/attention/transparent/0/100.webp"
COVER = "uploads/blog/summer.png"

POST = sample(
    schemas.BlogPostFeed,
    id=3,
    slug="summer-news",
    category=1,
    mainImagePath=COVER,
    translations={"en": {"title": "Summer news", "subtitle": "What is new", "body": "<p>word</p> " * 400}},
)
PRODUCT = sample(
    schemas.ProductCard,
    id=1,
    slug="shoe",
    active=True,
    category=5,
    mainImagePath="uploads/products/shoe.png",
    translations={"en": {"name": "Shoe", "description": "<p>Leather</p>"}},
    finalPrice=150,
    effectivePrice=110,
    priorPrice=150,
    announcedDiscountPercent=26,
    pricePerUnit={"amount": 8, "priorAmount": 10, "per": "l", "quantity": 750, "unit": "ml"},
)
NAMES = {
    "/blog/category/1": sample(schemas.BlogCategoryDetail, id=1, translations={"en": {"name": "Announcements"}}),
    "/product/category/5": sample(schemas.ProductCategoryDetail, id=5, translations={"en": {"name": "Shoes"}}),
}


def serve(shop: Shop, *, posts: list[Json] | None = None, products: list[Json] | None = None) -> None:
    answers: dict[str, Any] = {
        "/blog/post/feed": [POST] if posts is None else posts,
        "/product": page_of(*([PRODUCT] if products is None else products)),
        **NAMES,
    }
    shop.configure(assetsDomain="assets.shop.test")
    shop.django.reply(lambda sent: answers.get(sent.path, httpx.Response(404, json={"detail": "Not found."})))


async def feed(shop: Shop, path: str = "/en/rss.xml", **options: Any) -> str:
    response = await shop.get(path, **options)
    assert response.status_code == 200, response.text
    assert response.headers["content-type"] == "application/rss+xml; charset=UTF-8"
    return response.text


async def test_the_stores_feed_has_its_posts_and_its_products(shop: Shop) -> None:
    serve(shop, products=[PRODUCT, {**PRODUCT, "id": 2, "active": False}])

    xml = await feed(shop)

    assert "<title><![CDATA[Summer news]]></title>" in xml
    assert f"<link>{ORIGIN}/en/blog/post/3/summer-news</link>" in xml
    assert "<category><![CDATA[Announcements]]></category>" in xml
    assert "<readingTime>2 min read</readingTime>" in xml
    assert f"<content:encoded><![CDATA[{POST['translations']['en']['body']}]]></content:encoded>" in xml
    assert f"<link>{ORIGIN}/en/products/1/shoe</link>" in xml
    assert "<category><![CDATA[Shoes]]></category>" in xml
    # A product that is off is on no page of the store.
    assert "/products/2/" not in xml


async def test_the_blogs_feed_never_asks_for_products(shop: Shop) -> None:
    serve(shop)
    xml = await feed(shop, "/en/blog/rss.xml")
    assert f"<link>{ORIGIN}/en/blog</link>" in xml
    assert f'<atom:link href="{ORIGIN}/en/blog/rss.xml" rel="self" type="application/rss+xml"/>' in xml
    assert "/products/" not in xml
    assert "/product" not in shop.django.paths


async def test_a_store_without_a_catalogue_syndicates_its_blog_alone(shop: Shop) -> None:
    shop.switch_off("catalogue")
    serve(shop)
    assert "/products/" not in await feed(shop)
    assert "/product" not in shop.django.paths


async def test_the_default_language_has_no_prefix(shop: Shop) -> None:
    serve(shop)
    xml = await feed(shop, "/rss.xml")
    assert f"<link>{ORIGIN}/blog/post/3/summer-news</link>" in xml
    assert f'<atom:link href="{ORIGIN}/rss.xml" rel="self" type="application/rss+xml"/>' in xml


async def test_prices_a_product_as_its_page_does(shop: Shop) -> None:
    shop.configure(defaultCurrency="USD")
    serve(shop)

    xml = await feed(shop)

    for line in (
        "<product:price>110</product:price>",
        "<product:currency>USD</product:currency>",
        "<product:discount>26%</product:discount>",
        "<product:originalPrice>150</product:originalPrice>",
        '<product:pricePerUnit per="l">8</product:pricePerUnit>',
        '<product:originalPricePerUnit per="l">10</product:originalPricePerUnit>',
    ):
        assert line in xml


async def test_pictures_are_the_stores_own_and_state_no_size(shop: Shop) -> None:
    greek = {**PRODUCT, "id": 2, "mainImagePath": "uploads/%CE%BA.png"}
    serve(shop, products=[PRODUCT, greek])
    shop.configure(blogCoverCropPosition="center")

    xml = await feed(shop)

    # A post's cover is cropped where the store chose; the type is that of what is served, not of the upload.
    cover = f"{MEDIA}/{COVER}/{PICTURE.replace('attention', 'center')}"
    assert f'<enclosure url="{cover}" length="0" type="image/webp"/>' in xml
    assert f'url="{MEDIA}/uploads/products/shoe.png/{PICTURE}"' in xml
    # Encoded again it would be a second address of the same picture.
    assert f'url="{MEDIA}/uploads/%CE%BA.png/{PICTURE}"' in xml
    assert not re.findall(r"<media:content [^>]*(?:width|height)=", xml)


async def test_a_post_without_a_picture_names_none(shop: Shop) -> None:
    serve(shop, posts=[{**POST, "mainImagePath": ""}], products=[])
    xml = await feed(shop)
    assert "Summer news" in xml
    assert not re.search("media_stream-image|<media:content|<enclosure", xml)


async def test_escapes_a_title_in_the_pictures_text(shop: Shop) -> None:
    translations = {"en": {**POST["translations"]["en"], "title": 'Say "hi" & <wave>'}}
    serve(shop, posts=[{**POST, "translations": translations}])
    assert 'alt="Say &quot;hi&quot; &amp; &lt;wave&gt;"' in await feed(shop, "/en/blog/rss.xml")


async def test_reads_no_category_for_a_product_without_one(shop: Shop) -> None:
    serve(shop, products=[{**PRODUCT, "category": None}])
    assert "[Shoes]" not in await feed(shop)
    assert "/product/category/5" not in shop.django.paths


async def test_reads_everything_as_the_store_in_the_feeds_language(shop: Shop) -> None:
    serve(shop)

    await feed(shop, headers={"x-forwarded-host": "evil.example"})

    def asked_as(sent: Sent) -> tuple[str, str]:
        return sent.headers["x-forwarded-host"], sent.headers["x-language"]

    assert {asked_as(sent) for sent in shop.django.requests} == {("shop.test", "en")}


@pytest.mark.parametrize(
    ("store", "image"),
    [
        ({"logoLightUrl": "https://assets.shop.test/logo.png"}, "https://assets.shop.test/logo.png"),
        ({"logoLightUrl": "", "isPlatformStorefront": True}, f"{ORIGIN}/screenshots/1024x593.png"),
        ({"logoLightUrl": "", "isPlatformStorefront": False}, None),
    ],
)
async def test_the_channels_picture_is_the_stores_logo(shop: Shop, store: Json, image: str | None) -> None:
    serve(shop)
    shop.configure(**store)
    channel = (await feed(shop)).partition("<item>")[0]
    assert re.findall("<image>.*?<url>(.*?)</url>", channel, re.DOTALL) == ([image] if image else [])


async def test_the_edge_keeps_it_under_the_stores_purge_tags(shop: Shop) -> None:
    serve(shop)
    headers = (await shop.get("/en/rss.xml")).headers
    assert headers["cache-tag"] == "storefront-html,storefront-html-test"
    assert headers["cloudflare-cdn-cache-control"] == "max-age=60, stale-while-revalidate=86400"
    assert headers["cache-control"] == "no-cache"


async def test_a_build_is_kept_for_the_next_reader(shop: Shop) -> None:
    serve(shop)
    first = await feed(shop)
    asked = len(shop.django.requests)
    assert await feed(shop) == first
    assert len(shop.django.requests) == asked


@pytest.mark.parametrize("path", ["/en/rss.xml", "/en/blog/rss.xml"])
async def test_there_is_none_in_a_language_the_store_does_not_serve(shop: Shop, path: str) -> None:
    serve(shop)
    shop.configure(availableLocales=["el"])
    assert (await shop.get(path)).status_code == 404
    assert "/blog/post/feed" not in shop.django.paths


@pytest.mark.parametrize("path", ["/rss.xml", "/blog/rss.xml"])
async def test_there_is_none_without_a_blog(shop: Shop, path: str) -> None:
    serve(shop)
    shop.switch_off("blog")
    refused = await shop.get(path)
    assert (refused.status_code, refused.headers["cache-control"]) == (404, "private, no-store")
    assert "/blog/post/feed" not in shop.django.paths


@pytest.mark.parametrize("answer", [httpx.Response(502, json={"detail": "boom"}), [{"id": "not a post"}]])
async def test_a_feed_that_cannot_be_made_says_nothing_of_why(shop: Shop, answer: Any) -> None:
    shop.django.reply(answer)

    response = await shop.get("/en/blog/rss.xml")

    assert (response.status_code, response.json()["statusMessage"]) == (500, "Failed to generate RSS feed")
    assert response.headers["cache-control"] == "private, no-store"
    assert shop.logged("rss:generate")
