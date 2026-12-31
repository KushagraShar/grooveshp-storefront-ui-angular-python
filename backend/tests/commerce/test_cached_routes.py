"""Every cached route: the name Django purges it by, how long it is kept, and whose entry it is."""

from typing import Any

import pytest

from app.core import cached_route as cached_route_module
from app.core.storage import cache_storage
from app.core.tenant import get_tenant_config, invalidate_tenant_configs
from app.schemas import django as schemas
from tests.commerce.samples import Json, page_of, sample
from tests.commerce.shop import Shop

_MINUTE = 60
_HOUR = 60 * _MINUTE
_DAY = 24 * _HOUR

PAGE = page_of()
SUGGESTIONS = {"surface": "pdp", "items": []}
FOUND = sample(schemas.ProductMeiliSearchResponse, results=[])
LEGAL_IDENTITY = sample(schemas.MerchantLegalIdentity)
# Before Django cuts its own answer: the stores' offers, and one product's delivery, are never served stale.
NEVER_STALE = None

# url, the cache's name, Django's answer, fresh for, served stale for
CACHED: list[tuple[str, str, Any, int, int | None]] = [
    ("/api/blog/authors", "BlogAuthorViewSet", PAGE, _HOUR, _DAY),
    ("/api/blog/authors/1", "BlogAuthorDetail", sample(schemas.RetrieveBlogAuthorResponse), _HOUR, _DAY),
    ("/api/blog/authors/1/posts", "BlogAuthorPostsViewSet", PAGE, 10 * _MINUTE, _HOUR),
    ("/api/blog/categories", "BlogCategoryViewSet", PAGE, 30 * _MINUTE, _DAY),
    ("/api/blog/categories/1", "BlogCategoryDetail", sample(schemas.RetrieveBlogCategoryResponse), 30 * _MINUTE, _DAY),
    ("/api/blog/categories/1/posts", "BlogCategoryPostsViewSet", PAGE, 10 * _MINUTE, _HOUR),
    ("/api/blog/comments", "BlogCommentViewSet", PAGE, 5 * _MINUTE, _HOUR),
    ("/api/blog/posts", "BlogPostViewSet", PAGE, 10 * _MINUTE, _DAY),
    ("/api/blog/posts/1", "BlogPostDetailViewSet", sample(schemas.RetrieveBlogPostResponse), 10 * _MINUTE, 2 * _HOUR),
    ("/api/blog/posts/1/comments", "BlogPostComments", PAGE, 5 * _MINUTE, _HOUR),
    ("/api/blog/posts/1/related-posts", "BlogPostRelatedPosts", [], 6 * _HOUR, _DAY),
    ("/api/blog/tags", "BlogTagViewSet", PAGE, 30 * _MINUTE, _DAY),
    ("/api/pay-way", "PayWayViewSet", PAGE, 5 * _MINUTE, 30 * _MINUTE),
    ("/api/products", "ProductViewSet", PAGE, 5 * _MINUTE, NEVER_STALE),
    ("/api/products/1", "ProductDetailViewSet", sample(schemas.RetrieveProductResponse), 10 * _MINUTE, _HOUR),
    ("/api/products/1/images", "ProductImagesViewSet", [], 10 * _MINUTE, _HOUR),
    (
        "/api/products/1/price-history",
        "product-price-history",
        {"currency": "EUR", "spells": []},
        10 * _MINUTE,
        _HOUR,
    ),
    ("/api/products/1/recommendations?surface=pdp", "productRecommendations", SUGGESTIONS, _HOUR, _DAY),
    ("/api/products/1/reviews", "ProductReviewsViewSet", PAGE, _HOUR, _DAY),
    ("/api/products/1/variants", "ProductVariantsViewSet", {"axes": [], "variants": []}, 10 * _MINUTE, _HOUR),
    ("/api/products/attributes", "ProductAttributeViewSet", PAGE, 5 * _MINUTE, _HOUR),
    ("/api/products/attributes/values", "ProductAttributeValueViewSet", PAGE, 5 * _MINUTE, _HOUR),
    ("/api/products/brands/all", "ProductBrandAll", [], _HOUR, _DAY),
    ("/api/products/categories", "ProductCategoryViewSet", PAGE, _HOUR, _DAY),
    ("/api/products/categories/all", "ProductCategoryAll", [], _HOUR, _DAY),
    (
        "/api/products/categories/1",
        "ProductCategoryDetail",
        sample(schemas.RetrieveProductCategoryResponse),
        _HOUR,
        _DAY,
    ),
    ("/api/products/search?query=a", "SearchProductViewSet", FOUND, _MINUTE, NEVER_STALE),
    ("/api/promotions?languageCode=el", "PublicPromotionList", [], 5 * _MINUTE, 30 * _MINUTE),
    ("/api/promotions/product/1", "ProductPromotionList", [], 5 * _MINUTE, NEVER_STALE),
    ("/api/recommendations?surface=cart", "productRecommendations", SUGGESTIONS, 5 * _MINUTE, 30 * _MINUTE),
    ("/api/regions", "RegionViewSet", PAGE, 5 * _MINUTE, 30 * _MINUTE),
    ("/api/search/blog-posts?query=a", "SearchBlogPostViewSet", FOUND, _MINUTE, NEVER_STALE),
    (
        "/api/search/trending",
        "SearchTrending",
        sample(schemas.ListTrendingSearchesResponse, results=[]),
        5 * _MINUTE,
        30 * _MINUTE,
    ),
    ("/api/settings/public", "settingsPublic", sample(schemas.PublicSettings), _MINUTE, 10 * _MINUTE),
    (
        "/api/shipping/free-shipping-info",
        "shipping.freeShippingInfo",
        sample(schemas.GetFreeShippingInfoResponse),
        _MINUTE,
        5 * _MINUTE,
    ),
    (
        "/api/shipping/lockers/boxnow?compartmentSize=1",
        "shipping.lockers",
        page_of(),
        _HOUR,
        6 * _HOUR,
    ),
    ("/api/shipping/options?countryCode=GR", "shipping.options", [], _MINUTE, 5 * _MINUTE),
    ("/api/shipping/policy", "shipping.policy", [], 30 * _MINUTE, _DAY),
    ("/api/shipping/product/1", "shipping.product", {"estimate": None}, 5 * _MINUTE, NEVER_STALE),
    ("/api/tenant/legal-identity", "tenantLegalIdentity", LEGAL_IDENTITY, 30 * _MINUTE, 4 * _HOUR),
]
ROUTES = pytest.mark.parametrize(("url", "name", "answer"), [row[:3] for row in CACHED], ids=[row[0] for row in CACHED])


async def entries(name: str = "") -> set[str]:
    return set(await cache_storage().get_keys(f"nitro:handlers:{name}"))


@pytest.mark.parametrize(("url", "name", "answer", "fresh", "stale"), CACHED, ids=[row[0] for row in CACHED])
async def test_is_kept_under_the_name_django_purges(
    shop: Shop, url: str, name: str, answer: Any, fresh: int, stale: int | None
) -> None:
    shop.django.reply(answer)

    response = await shop.get(url)

    assert response.status_code == 200, response.text
    kept = f"s-maxage={fresh}, stale-while-revalidate={stale}" if stale else f"max-age={fresh}"
    assert response.headers["cache-control"] == kept
    [entry] = await entries()
    assert entry.startswith(f"nitro:handlers:{name}:")

    asked = len(shop.django.requests)
    assert (await shop.get(url)).json() == response.json()
    assert len(shop.django.requests) == asked


@ROUTES
async def test_is_the_stores_and_the_languages_own(shop: Shop, url: str, name: str, answer: Any) -> None:
    shop.django.reply(answer)
    spoofed = {"x-forwarded-host": "evil.example"}

    await shop.get(url, headers=spoofed)
    greek = await entries()
    await shop.get(url, headers={**spoofed, "x-language": "en"})
    english = await entries() - greek
    await shop.get(url, headers={**spoofed, "host": "other.test"})
    other_store = await entries() - greek - english

    assert [len(keys) for keys in (greek, english, other_store)] == [1, 1, 1]
    assert not any("evil" in key for key in await entries())


@ROUTES
async def test_is_not_read_again_after_the_stores_settings_changed(
    shop: Shop, url: str, name: str, answer: Any
) -> None:
    """What a route returns was built from the store's features: a purge of them files it anew."""
    shop.django.reply(answer)
    await shop.get(url)
    before = await entries()

    await invalidate_tenant_configs("shop.test")
    await get_tenant_config("shop.test")
    await shop.get(url)

    assert len(await entries() - before) == 1


# --- the key is what the route forwards ---

LISTS: dict[str, Any] = {
    "/api/blog/authors": schemas.ListBlogAuthorQuery,
    "/api/blog/categories": schemas.ListBlogCategoryQuery,
    "/api/blog/comments": schemas.ListBlogCommentQuery,
    "/api/blog/posts/7/comments": schemas.ListBlogPostCommentsQuery,
    "/api/blog/posts": schemas.ListBlogPostQuery,
    "/api/blog/tags": schemas.ListBlogTagQuery,
    "/api/regions": schemas.ListRegionQuery,
}


async def key_of(shop: Shop, url: str) -> str | None:
    """The entry a request makes; `None` when it is answered from one there is, or refused."""
    before = await entries()
    await shop.get(url)
    return next(iter(await entries() - before), None)


@pytest.mark.parametrize("url", LISTS)
async def test_one_list_is_never_served_as_another(shop: Shop, url: str) -> None:
    shop.django.reply(PAGE)
    await shop.get(url)

    assert await key_of(shop, f"{url}?utm_source=newsletter") is None
    assert await key_of(shop, f"{url}?page=2") is not None
    assert await key_of(shop, f"{url}?pageSize=3&page=2") is not None
    # The same two parameters, written the other way round.
    assert await key_of(shop, f"{url}?page=2&pageSize=3") is None


@pytest.fixture
def asked_keys(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """The keys the cache is asked for, without a route behind it: one is made before its query is judged."""
    asked: list[str] = []

    async def remember(stored_at: str, *_: Any, **__: Any) -> Json:
        asked.append(stored_at)
        return {"code": 200, "headers": {"etag": "", "last-modified": ""}, "body": "[]"}

    monkeypatch.setattr(cached_route_module, "cached", remember)
    return asked


@pytest.mark.parametrize(("url", "model"), LISTS.items())
async def test_the_key_names_every_parameter_the_route_forwards(
    shop: Shop, asked_keys: list[str], url: str, model: Any
) -> None:
    names = [field.alias or name for name, field in model.model_fields.items()]

    for query in ("", *(f"?{name}=1" for name in names)):
        await shop.get(url + query)

    assert len(names) > 1
    assert len(set(asked_keys)) == len(names) + 1


async def test_tells_one_posts_comments_from_anothers(shop: Shop) -> None:
    shop.django.reply(PAGE)

    assert await key_of(shop, "/api/blog/posts/7/comments?pageSize=3") is not None
    assert await key_of(shop, "/api/blog/posts/8/comments?pageSize=3") is not None


@pytest.mark.parametrize(
    ("one", "other"),
    [
        ("category=3", "category=4"),
        # A value that reads like two parameters.
        ("search=a%26category%3D2", "search=a&category=2"),
        ("tags=1&tags=2", "tags=12"),
        ("tags=1&tags=2", "tags=1%2C2"),
    ],
)
async def test_tells_two_filters_of_the_blog_apart(shop: Shop, asked_keys: list[str], one: str, other: str) -> None:
    await shop.get(f"/api/blog/posts?{one}")
    await shop.get(f"/api/blog/posts?{other}")

    assert len(set(asked_keys)) == 2


@pytest.mark.parametrize(
    ("url", "params"),
    [
        (
            "/api/products/search?query=a",
            [
                "attributeValues=10",
                "brands=3",
                "categories=1",
                "facets=category",
                "inStock=true",
                "languageCode=en",
                "likesMin=3",
                "limit=5",
                "offset=40",
                "onOffer=true",
                "priceMax=100",
                "priceMin=10",
                "scopeCategory=12",
                "sidebarFacets=true",
                "sort=price:asc",
                "viewsMin=7",
            ],
        ),
        ("/api/search/trending?languageCode=el", ["limit=4", "limit=8", "contentType=blog"]),
        ("/api/promotions/product/2?utm_source=x", ["languageCode=en"]),
        ("/api/products/42/reviews?page=1", ["ordering=createdAt", "ordering=-createdAt"]),
        (
            "/api/shipping/options?countryCode=GR",
            ["orderValueAmount=99", "currency=USD", "weightGrams=5000", "regionId=GR-M"],
        ),
        ("/api/regions?country=GR", ["shippable=true"]),
        ("/api/recommendations?surface=cart", ["limit=3", "seeds=4,9", "seeds=4,10"]),
    ],
)
async def test_each_filter_has_an_entry_of_its_own(shop: Shop, url: str, params: list[str]) -> None:
    answers = {row[0].partition("?")[0]: row[2] for row in CACHED}
    path = url.partition("?")[0].replace("/42", "/1").replace("/2", "/1")
    shop.django.reply(answers[path])
    await shop.get(url)

    missed = [param for param in params if await key_of(shop, f"{url}&{param}") is None]

    assert missed == []


async def test_the_first_page_of_a_search_is_one_entry_however_it_is_asked(shop: Shop) -> None:
    shop.django.reply(FOUND)
    await shop.get("/api/products/search?query=laptop")

    assert await key_of(shop, "/api/products/search?query=laptop&limit=20&offset=0") is None
