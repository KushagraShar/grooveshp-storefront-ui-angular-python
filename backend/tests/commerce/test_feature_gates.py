"""A route whose Django endpoint belongs to a store feature answers 404 itself while the store has it off.

Django is not asked, so a stranger walking the routes logs no `feature_gate:refused` as the storefront's own.
"""

import pytest

from tests.commerce.shop import Shop

GATED: list[tuple[str, str, tuple[str, ...]]] = [
    ("GET", "/api/blog/authors", ("blog",)),
    ("GET", "/api/blog/authors/1", ("blog",)),
    ("GET", "/api/blog/authors/1/posts", ("blog",)),
    ("GET", "/api/blog/categories", ("blog",)),
    ("GET", "/api/blog/categories/1", ("blog",)),
    ("GET", "/api/blog/categories/1/posts", ("blog",)),
    ("GET", "/api/blog/posts", ("blog",)),
    ("GET", "/api/blog/posts/1", ("blog",)),
    ("GET", "/api/blog/posts/1/related-posts", ("blog",)),
    ("GET", "/api/blog/tags", ("blog",)),
    ("PUT", "/api/blog/posts/1/like", ("blog",)),
    ("DELETE", "/api/blog/posts/1/like", ("blog",)),
    ("POST", "/api/blog/posts/1/update-view-count", ("blog",)),
    ("POST", "/api/blog/posts/1/quiz/complete", ("blog", "loyalty")),
    ("POST", "/api/blog/posts/liked-posts", ("blog",)),
    ("GET", "/api/search/blog-posts?query=a", ("blog",)),
    ("GET", "/api/blog/comments", ("blogComments",)),
    ("GET", "/api/blog/posts/1/comments", ("blogComments",)),
    ("GET", "/api/blog/comments/1/replies", ("blogComments",)),
    ("POST", "/api/blog/comments", ("blogComments",)),
    ("PUT", "/api/blog/comments/1", ("blogComments",)),
    ("DELETE", "/api/blog/comments/1", ("blogComments",)),
    ("PUT", "/api/blog/comments/1/like", ("blogComments",)),
    ("DELETE", "/api/blog/comments/1/like", ("blogComments",)),
    ("POST", "/api/blog/comments/liked-comments", ("blogComments",)),
    ("POST", "/api/cart/agent-token", ("cart",)),
    ("DELETE", "/api/cart/checkout-reminder", ("cart",)),
    ("POST", "/api/cart/checkout-reminder", ("cart",)),
    ("POST", "/api/cart/claim", ("cart",)),
    ("DELETE", "/api/cart/coupon", ("cart", "promotions")),
    ("POST", "/api/cart/coupon", ("cart", "promotions")),
    ("GET", "/api/cart/coupons", ("cart", "promotions")),
    ("DELETE", "/api/cart", ("cart",)),
    ("DELETE", "/api/cart/items/1", ("cart",)),
    ("PUT", "/api/cart/items/1", ("cart",)),
    ("POST", "/api/cart/items", ("cart",)),
    ("POST", "/api/cart/quote", ("cart",)),
    ("POST", "/api/cart/release-reservations", ("cart",)),
    ("POST", "/api/cart/reserve-stock", ("cart",)),
    ("POST", "/api/orders", ("cart",)),
    ("POST", "/api/contact/attachment", ("contactAttachments",)),
    ("POST", "/api/feedback", ("feedback",)),
    ("POST", "/api/giftcard/check", ("giftCards",)),
    ("GET", "/api/giftcard/mine", ("giftCards",)),
    ("POST", "/api/giftcard/purchase", ("giftCards",)),
    ("POST", "/api/meta-capi/view-content", ("catalogue",)),
    ("GET", "/api/products", ("catalogue",)),
    ("GET", "/api/products/search?query=a", ("catalogue",)),
    ("GET", "/api/products/1", ("catalogue",)),
    ("GET", "/api/products/1/images", ("catalogue",)),
    ("GET", "/api/products/1/variants", ("catalogue",)),
    ("GET", "/api/products/1/reviews", ("catalogue", "productReviews")),
    ("GET", "/api/products/1/price-history", ("catalogue", "priceHistory")),
    ("GET", "/api/products/1/recommendations", ("productSuggestions",)),
    ("POST", "/api/products/1/update-view-count", ("catalogue",)),
    ("GET", "/api/products/attributes", ("catalogue",)),
    ("GET", "/api/products/attributes/values", ("catalogue",)),
    ("GET", "/api/products/brands/all", ("catalogue",)),
    ("GET", "/api/products/categories", ("catalogue",)),
    ("GET", "/api/products/categories/all", ("catalogue",)),
    ("GET", "/api/products/categories/1", ("catalogue",)),
    ("GET", "/api/products/alerts", ("productAlerts",)),
    ("POST", "/api/products/alerts", ("productAlerts",)),
    ("DELETE", "/api/products/alerts/1", ("productAlerts",)),
    ("GET", "/api/products/favourites", ("favourites",)),
    ("POST", "/api/products/favourites", ("favourites",)),
    ("POST", "/api/products/favourites/favourites-by-products", ("favourites",)),
    ("DELETE", "/api/products/favourites/1", ("favourites",)),
    ("GET", "/api/products/reviews", ("productReviews",)),
    ("POST", "/api/products/reviews", ("productReviews",)),
    ("PATCH", "/api/products/reviews/1", ("productReviews",)),
    ("DELETE", "/api/products/reviews/1", ("productReviews",)),
    ("GET", "/api/promotions", ("promotions",)),
    ("GET", "/api/promotions/product/1", ("promotions",)),
    ("GET", "/api/recommendations?surface=cart", ("productSuggestions",)),
    ("GET", "/api/search?query=a", ("catalogue",)),
    ("GET", "/api/search/trending", ("catalogue",)),
]


@pytest.mark.parametrize(
    ("method", "url", "off"), [(method, url, off) for method, url, needs in GATED for off in needs]
)
async def test_answers_404_without_asking_django_while_the_feature_is_off(
    shop: Shop, method: str, url: str, off: str
) -> None:
    shop.switch_off(off)

    response = await shop.ask(method, url)

    assert response.status_code == 404
    assert shop.django.requests == []


@pytest.mark.parametrize(("method", "url"), [(method, url) for method, url, _ in GATED])
async def test_answers_something_else_with_its_features_on(shop: Shop, method: str, url: str) -> None:
    """Or the 404 above could be the route's own answer to an empty request, or no route at all."""
    shop.django.reply({})

    assert (await shop.ask(method, url)).status_code != 404


async def test_asks_for_the_blogs_trending_searches_without_a_catalogue(shop: Shop) -> None:
    shop.switch_off("catalogue")
    shop.django.reply([])

    await shop.get("/api/search/trending?contentType=blog")

    assert shop.django.paths == ["/search/trending"]


async def test_says_no_review_without_asking_django_while_reviews_are_off(shop: Shop) -> None:
    shop.switch_off("productReviews")
    shop.sign_in()

    response = await shop.get("/api/products/reviews/1/user-product-review")

    assert response.status_code == 204
    assert shop.django.requests == []


async def test_refuses_to_load_a_cart_the_store_no_longer_takes_orders_with(shop: Shop) -> None:
    shop.switch_off("cart")
    shop.keep_cart("9e1a5f0e-7c3b-4d5e-9f6a-1b2c3d4e5f60")

    response = await shop.get("/api/cart")

    assert response.status_code == 404
    assert shop.django.requests == []
