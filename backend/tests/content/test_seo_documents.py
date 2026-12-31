"""What crawlers and feed readers get of a store: `robots.txt`, the manifest, the sitemaps and the RSS feeds."""

import re
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from app.schemas import django as schemas
from app.seo.news_sitemap import NEWS_SITEMAP_MAX_ENTRIES
from app.seo.robots_txt import CLOSED_ROBOTS_TXT
from app.seo.sitemap import SITEMAP_MAX_BYTES, _fits
from app.shared.theme.constants import PLATFORM_THEME_COLOR
from app.shared.theme.defaults import theme_defaults_for
from tests.commerce.samples import TIMESTAMP, Json, page_of, sample
from tests.commerce.shop import Sent, Shop
from tests.content.documents import release

ORIGIN = "https://shop.test"
LAST_PAGE = {"next": None, "previous": None}
DOWN = httpx.Response(500, json={"detail": "upstream down"})


def tags(xml: str, name: str) -> list[str]:
    return re.findall(rf"<{name}(?: [^>]*)?>(.*?)</{name}>", xml, re.DOTALL)


def named(**names: str) -> Json:
    """The translations of a record that is called `names` in each language."""
    return {locale: {"name": name, "description": ""} for locale, name in names.items()}


def titled(**titles: str) -> Json:
    return {locale: {"title": title, "subtitle": ""} for locale, title in titles.items()}


def post(id_: int, titles: Json | None = None, **changes: Any) -> Json:
    translations = titled(**(titles or {"el": "Νέα"}))
    record = {
        "id": id_,
        "slug": f"post-{id_}",
        "updatedAt": TIMESTAMP,
        "publishedAt": TIMESTAMP,
        "translations": translations,
    }
    return sample(schemas.BlogPost, **{**record, "translatedLocales": list(translations), **changes})


def product(id_: int, **changes: Any) -> Json:
    record = {
        "id": id_,
        "slug": f"product-{id_}",
        "active": True,
        "mainImagePath": "",
        "translations": named(el="Καρέκλα"),
    }
    return sample(schemas.ProductCard, **{**record, "updatedAt": TIMESTAMP, "createdAt": TIMESTAMP, **changes})


def category(model: Any, id_: int, slug: str, **names: str) -> Json:
    return sample(model, id=id_, slug=slug, updatedAt=TIMESTAMP, translations=named(**(names or {"el": "Όνομα"})))


def text(slug: str, *locales: str) -> Json:
    """A text of the store (`/info/<slug>`, or a legal page) that is written in `locales`."""
    return sample(schemas.ContentPage, slug=slug, updatedAt=TIMESTAMP, translatedLocales=list(locales or ("el",)))


def serve(shop: Shop, **answers: Any) -> None:
    """Django with one record of each kind; `answers` replace its answers by the list's name."""
    lists: Json = {
        "blog/post": page_of(post(1)),
        "blog/category": page_of(category(schemas.BlogCategory, 10, "tech")),
        "product": page_of(product(100)),
        "product/category": page_of(category(schemas.ProductCategory, 200, "electronics")),
        "content-page": page_of(),
        "builder/published": release(),
        **{name.replace("__", "/").replace("_", "-"): answer for name, answer in answers.items()},
    }

    def reply(sent: Sent) -> Any:
        answer = lists.get(sent.path.removeprefix("/"), httpx.Response(404, json={"detail": "Not found."}))
        return answer(sent) if callable(answer) else answer

    shop.django.reply(reply)


def switch_news_on(shop: Shop) -> None:
    shop.configure(preferences={**shop.django.store["preferences"], "newsSitemap": True})


# --- robots.txt ---


async def test_robots_name_the_stores_own_sitemaps(shop: Shop) -> None:
    response = await shop.get("/robots.txt")
    assert response.status_code == 200
    assert re.findall("Sitemap: (.*)", response.text) == [f"{ORIGIN}/sitemap.xml"]
    # A switch of the store must reach the copy Cloudflare keeps.
    assert response.headers["cache-tag"] == "storefront-html,storefront-html-test"


async def test_robots_name_the_news_sitemap_while_the_store_has_one(shop: Shop) -> None:
    switch_news_on(shop)
    response = await shop.get("/robots.txt")
    assert re.findall("Sitemap: (.*)", response.text) == [f"{ORIGIN}/sitemap.xml", f"{ORIGIN}/news-sitemap.xml"]


async def test_robots_keep_crawlers_out_of_a_second_address_of_the_store(shop: Shop) -> None:
    shop.configure(primaryDomain="www.shop.test")
    # The Host decides: a forwarded one cannot make an alias indexable.
    response = await shop.get("/robots.txt", headers={"x-forwarded-host": "www.shop.test"})
    assert (response.status_code, response.text) == (200, CLOSED_ROBOTS_TXT)
    assert "cache-tag" not in response.headers


async def test_robots_of_a_store_without_a_domain_name_the_requests_host(shop: Shop) -> None:
    shop.configure(primaryDomain="")
    assert f"Sitemap: {ORIGIN}/sitemap.xml" in (await shop.get("/robots.txt")).text


# --- the manifest ---


async def manifest(shop: Shop, **store: Any) -> Json:
    shop.configure(storeName="Aurora Store", storeDescription="", faviconUrl="", **store)
    response = await shop.get("/manifest.webmanifest")
    assert (response.status_code, response.headers["content-type"]) == (200, "application/manifest+json")
    return response.json()


async def test_a_store_installs_under_its_own_name_and_colour(shop: Shop) -> None:
    theme = theme_defaults_for("volt")
    accent = {**theme["colors"], "light": {**theme["colors"]["light"], "accent": "#b3694b"}}
    serve(shop, builder__published=release(theme={**theme, "colors": accent}))

    body = await manifest(shop)

    assert (body["name"], body["short_name"], body["theme_color"]) == ("Aurora Store", "Aurora Store", "#b3694b")
    assert body["lang"] == "el"


@pytest.mark.parametrize(
    ("name", "short_name"),
    [
        ("Webside Store", "Webside Stor"),
        ("Acme — Handmade Goods", "Acme"),
        ("Delta | Sigma", "Delta"),
        ("Short", "Short"),
    ],
)
async def test_a_short_name_is_the_names_first_part(shop: Shop, name: str, short_name: str) -> None:
    serve(shop)
    shop.configure(storeName=name)
    assert (await shop.get("/manifest.webmanifest")).json()["short_name"] == short_name


@pytest.mark.parametrize(
    ("favicon", "icon"),
    [
        ("https://a.test/icon.png", {"src": "https://a.test/icon.png", "purpose": "any", "type": "image/png"}),
        ("https://a.test/icon.svg", {"src": "https://a.test/icon.svg", "purpose": "any", "type": "image/svg+xml"}),
        ("https://a.test/icon", {"src": "https://a.test/icon", "purpose": "any"}),
    ],
)
async def test_an_icon_states_no_size_it_does_not_know(shop: Shop, favicon: str, icon: Json) -> None:
    serve(shop)
    shop.configure(faviconUrl=favicon)
    assert (await shop.get("/manifest.webmanifest")).json()["icons"] == [icon]


async def test_only_the_platform_lends_its_icons(shop: Shop) -> None:
    serve(shop)
    assert (await manifest(shop, isPlatformStorefront=False))["icons"] == []


async def test_a_host_without_a_store_gets_the_platforms_manifest(shop: Shop) -> None:
    shop.django.store = {"detail": "not a store"}
    body = (await shop.get("/manifest.webmanifest")).json()
    assert body["theme_color"] == PLATFORM_THEME_COLOR
    assert [icon["sizes"] for icon in body["icons"]] == ["192x192", "512x512", "512x512"]


# --- the sitemap ---


async def sitemap(shop: Shop, status: int = 200) -> str:
    response = await shop.get("/sitemap.xml")
    assert response.status_code == status, response.text
    return response.text


def paths(xml: str) -> list[str]:
    return [address.removeprefix(ORIGIN) or "/" for address in tags(xml, "loc")]


async def test_lists_every_record_at_its_address(shop: Shop) -> None:
    serve(shop)
    listed = paths(await sitemap(shop))
    assert {"/blog/post/1/post-1", "/blog/category/10/tech", "/products/100/product-100"} <= set(listed)
    assert {"/", "/products", "/blog", "/products/category/200/electronics"} <= set(listed)


@pytest.mark.parametrize(
    ("feature", "prefix", "resources"),
    [
        ("blog", "/blog", ("/blog/post", "/blog/category")),
        ("catalogue", "/products", ("/product", "/product/category")),
    ],
)
async def test_lists_nothing_of_a_feature_that_is_off(
    shop: Shop, feature: str, prefix: str, resources: Iterable[str]
) -> None:
    shop.switch_off(feature)
    serve(shop)
    listed = paths(await sitemap(shop))
    assert not [path for path in listed if path.startswith(prefix)]
    assert "/contact" in listed
    assert not set(resources) & set(shop.django.paths)


async def test_reads_the_lists_as_the_store_of_the_host_and_names_its_domain(shop: Shop) -> None:
    serve(shop)
    await shop.get("/sitemap.xml", headers={"x-forwarded-host": "evil.example"})
    assert {sent.headers["x-forwarded-host"] for sent in shop.django.requests} == {"shop.test"}


async def test_lists_a_text_once_where_it_is_served(shop: Shop) -> None:
    """`/info/terms` leads to `/terms-of-use`: listing it too would advertise two addresses for one page."""
    serve(shop, content_page=page_of(text("shipping", "el", "en"), text("terms", "el"), text("faq")))
    listed = paths(await sitemap(shop))
    assert {"/info/shipping", "/en/info/shipping", "/terms-of-use", "/info/faq"} <= set(listed)
    assert not {"/info/terms", "/en/info/faq", "/en/terms-of-use", "/privacy-policy"} & set(listed)


async def test_lists_the_stores_custom_pages_and_no_route_twice(shop: Shop) -> None:
    serve(shop, builder__published=release(pages=("home", "about", "offers", "en", "kelari")))
    listed = paths(await sitemap(shop))
    assert {"/kelari", "/en/kelari", "/about"} <= set(listed)
    assert not {"/home", "/en/en"} & set(listed)
    # Not published by the store, and its route answers 404 until it is.
    assert "/vision" not in listed


async def test_lists_a_record_in_the_languages_it_is_written_in(shop: Shop) -> None:
    both = product(1, translations=named(el="Καρέκλα", en="Chair"))
    greek = product(2, translations=named(el="Τραπέζι", en=""))
    serve(shop, product=page_of(both, greek))

    xml = await sitemap(shop)

    assert [path for path in paths(xml) if "/products/" in path and "category" not in path] == [
        "/products/1/product-1",
        "/products/2/product-2",
        "/en/products/1/product-1",
    ]
    entry = next(entry for entry in tags(xml, "url") if f"<loc>{ORIGIN}/en/products/1/" in entry)
    greek_address, english = f"{ORIGIN}/products/1/product-1", f"{ORIGIN}/en/products/1/product-1"
    assert re.findall(r'hreflang="([^"]+)" href="([^"]+)"', entry) == [
        ("el-GR", greek_address),
        ("en-US", english),
        ("x-default", greek_address),
    ]


async def test_a_store_in_one_language_lists_that_alone(shop: Shop) -> None:
    shop.configure(availableLocales=["el"])
    serve(shop, product=page_of(product(1, translations=named(el="Καρέκλα", en="Chair"))))
    xml = await sitemap(shop)
    assert not [path for path in paths(xml) if path.startswith("/en")]
    assert "hreflang" not in xml


async def test_captions_a_products_picture_in_each_language(shop: Shop) -> None:
    translations = {
        "el": {"name": "Καρέκλα", "description": "<p>Δρυς &amp;\n  <b>καρυδιά</b></p>"},
        "en": {"name": "Chair", "description": f"<p>{'x' * 200}</p>"},
    }
    shop.configure(assetsDomain="assets.shop.test")
    serve(shop, product=page_of(product(1, mainImagePath="media/x.jpg", translations=translations), product(2)))

    xml = await sitemap(shop)

    variant = "1000/1000/contain/center/%23FFFFFF/5/85.jpeg"
    assert set(tags(xml, "image:loc")) == {f"https://assets.shop.test/media_stream-image/media/x.jpg/{variant}"}
    assert tags(xml, "image:title") == ["Καρέκλα", "Chair"]
    assert tags(xml, "image:caption") == ["Δρυς &amp; καρυδιά", "x" * 160]


@pytest.mark.parametrize(
    ("broken", "missing", "kept"),
    [
        ("blog__post", "/blog/post/1/post-1", "/products/100/product-100"),
        ("builder__published", "/kelari", "/blog/post/1/post-1"),
        ("content_page", "/terms-of-use", "/blog/post/1/post-1"),
    ],
)
async def test_a_sitemap_with_a_page_missing_is_kept_by_no_one(
    shop: Shop, broken: str, missing: str, kept: str
) -> None:
    serve(shop, **{broken: DOWN})

    response = await shop.get("/sitemap.xml")

    assert (response.status_code, response.headers["retry-after"]) == (503, "300")
    listed = paths(response.text)
    assert missing not in listed
    assert kept in listed


async def test_a_list_too_long_to_read_is_never_listed_in_part(shop: Shop, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.core.api.SITEMAP_MAX_ADDRESSES", 300)
    endless = {**page_of(product(100)), "links": {**LAST_PAGE, "next": "http://backend.test/api/v1/product?page=2"}}
    serve(shop, product=endless)

    listed = paths(await sitemap(shop, 503))

    assert not [path for path in listed if path.startswith("/products/100")]
    assert [line["host"] for line in shop.log if line.get("tag") == "list-too-long"] == ["shop.test"]


@pytest.mark.parametrize(
    ("addresses", "size", "fits", "told"),
    [
        (39_999, 0, True, []),
        (1, SITEMAP_MAX_BYTES * 8 // 10 - 1, True, []),
        (40_000, 0, True, ["sitemap-near-limit"]),
        (50_000, SITEMAP_MAX_BYTES, True, ["sitemap-near-limit"]),
        (50_001, 0, False, ["sitemap-too-large"]),
        (1, SITEMAP_MAX_BYTES + 1, False, ["sitemap-too-large"]),
    ],
)
def test_tells_of_a_file_before_it_is_too_large(
    lines: list[Json], addresses: int, size: int, fits: bool, told: list[str]
) -> None:
    assert _fits("shop.test", addresses, size) is fits
    assert [line["tag"] for line in lines] == told


# --- the news sitemap ---


async def news(shop: Shop, *posts: Json, **store: Any) -> httpx.Response:
    switch_news_on(shop)
    shop.configure(**store)

    def paginated(sent: Sent) -> Json:
        start = (int(sent.query["page"]) - 1) * 100
        rest = "http://backend.test/more" if start + 100 < len(posts) else None
        return {**page_of(*posts[start : start + 100]), "links": {**LAST_PAGE, "next": rest}}

    serve(shop, blog__post=paginated)
    return await shop.get("/news-sitemap.xml")


async def test_news_are_the_articles_of_the_last_two_days(shop: Shop) -> None:
    response = await news(shop, post(1, {"el": 'A & B\x0b <"new">'}), storeName="Fish & Co")

    assert (response.status_code, response.headers["content-type"]) == (200, "application/xml; charset=UTF-8")
    assert tags(response.text, "loc") == [f"{ORIGIN}/blog/post/1/post-1"]
    assert tags(response.text, "news:title") == ["A &amp; B &lt;&quot;new&quot;&gt;"]
    assert tags(response.text, "news:name") == ["Fish &amp; Co"]
    assert tags(response.text, "news:publication_date") == [TIMESTAMP]
    query = shop.django.last.query
    assert (query["currentlyPublished"], query["ordering"]) == ("true", "-publishedAt")
    window = datetime.now(UTC) - datetime.fromisoformat(query["publishedAfter"])
    assert timedelta(days=2) <= window < timedelta(days=2, minutes=1)


async def test_news_are_listed_in_each_language_the_store_serves(shop: Shop) -> None:
    both, greek = post(1, {"el": "Νέα", "en": "News"}), post(2)
    assert tags((await news(shop, both, greek)).text, "news:language") == ["el", "en", "el"]


async def test_news_without_an_article_are_an_empty_list(shop: Shop) -> None:
    response = await news(shop)
    assert response.status_code == 200
    assert "<urlset" in response.text
    assert "<url>" not in response.text


async def test_news_stop_at_the_most_google_reads(shop: Shop) -> None:
    both = [post(index, {"el": "Νέα", "en": "News"}) for index in range(2, 701)]
    # One in Greek alone, so the most is reached in the middle of a page.
    response = await news(shop, post(1), *both)
    assert len(tags(response.text, "loc")) == NEWS_SITEMAP_MAX_ENTRIES
    assert [sent.query["page"] for sent in shop.django.requests] == ["1", "2", "3", "4", "5", "6"]


async def test_news_are_off_until_the_store_switches_them_on(shop: Shop) -> None:
    serve(shop)
    assert (await shop.get("/news-sitemap.xml")).status_code == 404
    assert "/blog/post" not in shop.django.paths


@pytest.mark.parametrize("answer", [DOWN, {}])
async def test_news_that_cannot_be_read_are_no_empty_list(shop: Shop, answer: Any) -> None:
    switch_news_on(shop)
    serve(shop, blog__post=answer)

    response = await shop.get("/news-sitemap.xml")

    assert (response.status_code, response.text) == (503, "Service Unavailable")
    assert response.headers["retry-after"] == "300"
    assert shop.logged("news-sitemap:build")
