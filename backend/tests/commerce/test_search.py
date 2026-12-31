"""The product search, the guides, the palette that shows both, and what is trending."""

import pytest

from app.schemas import django as schemas
from tests.commerce.samples import UUID, Json, sample
from tests.commerce.shop import Sent, Shop

FOUND: Json = {
    "queryId": UUID,
    "relaxedQuery": None,
    "limit": 20,
    "offset": 0,
    "estimatedTotalHits": 0,
    "results": [],
}


async def test_searches_with_the_default_paging_and_facets(shop: Shop) -> None:
    shop.django.reply(FOUND)

    response = await shop.get("/api/products/search?languageCode=el")

    assert response.json() == FOUND
    assert shop.django.last.path == "/search/product"
    assert shop.django.last.query == {
        "query": "",
        "language_code": "el",
        "limit": "20",
        "offset": "0",
        "facets": "category,effective_price,likes_count,view_count,attribute_values",
    }


@pytest.mark.parametrize(
    ("asked", "forwarded"),
    [
        ("priceMin=500&priceMax=1500", {"price_min": "500", "price_max": "1500"}),
        ("likesMin=3&viewsMin=10", {"likes_min": "3", "views_min": "10"}),
        ("categories=1,2&sort=price:asc", {"categories": "1,2", "sort": "price:asc"}),
        # Django reads this one in camelCase.
        ("attributeValues=10,20", {"attributeValues": "10,20"}),
        ("brands=3,7&inStock=true&onOffer=1", {"brands": "3,7", "in_stock": "true", "on_offer": "1"}),
        ("sidebarFacets=true&scopeCategory=12", {"sidebar_facets": "true", "scope_category": "12"}),
        # A floor of nothing is a floor; an empty filter is none.
        ("priceMin=0&categories=&sort=", {"price_min": "0"}),
    ],
)
async def test_forwards_each_filter_under_djangos_name(shop: Shop, asked: str, forwarded: dict[str, str]) -> None:
    shop.django.reply(FOUND)

    await shop.get(f"/api/products/search?query=laptop&facets=category&limit=5&offset=10&{asked}")

    paging = {"query": "laptop", "facets": "category", "limit": "5", "offset": "10"}
    assert shop.django.last.query == {**paging, **forwarded}


@pytest.mark.parametrize(
    "url",
    [
        "/api/products/search?priceMin=cheap",
        "/api/products/search?limit=ten",
        "/api/products/search?viewsMin=1.5",
        "/api/products/search?inStock=ture",
        "/api/products/search?onOffer=maybe",
        "/api/search/blog-posts?languageCode=el",
        "/api/search/blog-posts?query=x&limit=ten",
        "/api/search/trending?limit=many",
    ],
)
async def test_refuses_a_filter_that_is_none(shop: Shop, url: str) -> None:
    assert (await shop.get(url)).status_code == 400
    assert shop.django.requests == []


async def test_reports_what_was_searched_and_how_much_was_found(shop: Shop) -> None:
    shop.django.reply(FOUND)

    await shop.get(
        "/api/products/search?query=laptop", headers={"x-forwarded-host": "evil.example", "x-language": "en"}
    )

    assert shop.event["search"] == {"query": "laptop", "resultCount": 0}
    assert shop.django.last.headers["x-forwarded-host"] == "shop.test"
    assert shop.django.last.headers["x-language"] == "en"


async def test_a_search_that_fails_says_no_more_than_that(shop: Shop) -> None:
    shop.django.reply({**FOUND, "results": "not-a-list"})
    assert (await shop.get("/api/products/search?query=a")).status_code == 422
    assert shop.logged("validation:response")

    shop.django.reply({"detail": "meilisearch: connection refused at 10.0.0.5"}, 503)
    response = await shop.get("/api/products/search?query=b")
    assert response.status_code == 503
    assert "meilisearch" not in response.text


async def test_searches_the_guides_on_their_own_pages(shop: Shop) -> None:
    shop.django.reply(FOUND)

    await shop.get("/api/search/blog-posts?query=power%20bank&languageCode=el&limit=3&offset=6")

    assert shop.django.last.path == "/search/blog/post"
    assert shop.django.last.query == {"query": "power bank", "language_code": "el", "limit": "3", "offset": "6"}


# --- the palette ---


async def test_the_palette_shows_products_and_guides(shop: Shop) -> None:
    posts = {**FOUND, "limit": 5}

    def answer(request: Sent) -> Json:
        return posts if request.path == "/search/blog/post" else FOUND

    shop.django.reply(answer)

    response = await shop.get("/api/search?query=power%20bank&languageCode=el")

    assert response.json() == {"products": FOUND, "blogPosts": posts}
    assert sorted(shop.django.paths) == ["/search/blog/post", "/search/product"]


async def test_the_palette_of_a_store_without_a_blog_asks_for_products_alone(shop: Shop) -> None:
    shop.switch_off("blog")
    shop.django.reply(FOUND)

    response = await shop.get("/api/search?query=power%20bank")

    assert response.json() == {"products": FOUND, "blogPosts": None}
    assert shop.django.paths == ["/search/product"]


async def test_the_palette_asks_nothing_for_nothing(shop: Shop) -> None:
    response = await shop.get("/api/search?query=%20&languageCode=el")

    assert response.json() == {"products": None, "blogPosts": None}
    assert shop.django.requests == []


# --- trending ---


async def test_forwards_only_the_trending_filters_given(shop: Shop) -> None:
    shop.django.reply(sample(schemas.ListTrendingSearchesResponse, results=[]))

    await shop.get("/api/search/trending?languageCode=el&contentType=product&limit=5")
    assert shop.django.last.path == "/search/trending"
    assert shop.django.last.query == {"language_code": "el", "content_type": "product", "limit": "5"}

    await shop.get("/api/search/trending")
    assert shop.django.last.query == {}


async def test_reports_a_click_without_an_answer(shop: Shop) -> None:
    click = {"queryId": UUID, "resultId": "1", "resultType": "product", "position": 1}
    shop.django.reply({"detail": "ok"})

    response = await shop.post("/api/search/click", click)

    assert (response.status_code, response.content) == (202, b"")
    assert (shop.django.last.path, shop.django.last.body) == ("/search/click", click)
