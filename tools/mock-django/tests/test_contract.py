"""Every answer that a page of the storefront reads, against the API's contract."""

import pytest

from .contract import problems

PUBLIC = """
/tenant/resolve?domain=localhost
/tenant/legal-identity
/settings/public
/redirects
/texts/overrides
/content-page
/content-page/terms
/whats-new/summary
/product
/product?category=1&price_min=10&ordering=-price&page_size=5
/product/1
/product/1/images
/product/1/variants
/product/1/price-history
/product/1/reviews
/product/category
/product/category/1
/product/category/all
/product/brand/all
/product/attribute
/product/attribute/value
/product/review
/product/review/1
/search/product?query=aurora
/search/blog/post?query=watt
/search/trending
/recommendations?product_ids=1,2
/promotion
/promotion/product/1
/blog/post
/blog/post/feed
/blog/post/1
/blog/post/1/related_posts
/blog/post/1/comments
/blog/category
/blog/category/1
/blog/category/1/posts
/blog/author
/blog/author/1
/blog/author/1/posts
/blog/tag
/blog/comment
/blog/comment/1
/blog/comment/1/replies
/cart
/country
/region
/region/GR/get_regions_by_country_alpha_2
/pay_way
/pay_way/1
/shipping/options?country_code=GR
/shipping/policy
/shipping/free-shipping-info
/shipping/cart
/shipping/product/1
/shipping/acs/stations
/shipping/boxnow/lockers
/shipping/boxnow/lockers/1
/loyalty/tiers
/loyalty/product/1/points
/loyalty/product/points?productIds=1,2
/user/subscription/newsletter
/builder/published
/builder/published/home
/builder/published/our-story
/builder/link-targets?product=1&blogPost=1
/builder/media/resolve?ids=1,2
""".split()

SIGNED_IN = """
/user/account/1
/user/account/1/favourite_products
/user/account/1/liked_blog_posts
/user/account/1/product_reviews
/user/account/1/notifications
/user/account/1/data_exports
/user/address
/user/address/1
/user/subscription
/user/subscription/topic
/user/email-preferences
/notification/user/unseen_count
/product/favourite
/product/alert
/product/review/2/user_product_review
/cart/coupons
/order/my_orders
/order/1001
/order/1002
/order/1003
/order/1004
/order/1005
/order/1001/withdrawal-eligibility
/order/1001/withdrawals
/loyalty/summary
/loyalty/transactions
/loyalty/referral
/giftcard/mine
/b2b/prices?ids=1,2
""".split()

STAFF = """
/builder/documents
/builder/documents/template:home
/builder/documents/template:home/versions
/builder/documents/template:home/versions/1
/builder/features
/builder/assistant
/builder/media
/builder/media/1
/builder/media/staff-resolve?ids=1
/builder/schedules
/builder/preview-links
/builder/brand-guide
/builder/brand-guide/history
/builder/link-labels?product=1&page=our-story&topic=1
/builder/link-search?q=
/builder/staff-session
""".split()


def check(api, address: str, **options) -> None:
    path = f"/api/v1{address}"
    answer = api.get(path, **options)
    assert answer.status_code == 200, answer.text
    assert problems("GET", path.partition("?")[0], 200, answer.json()) == []


@pytest.mark.parametrize("address", PUBLIC)
def test_public(api, address):
    check(api, address)


@pytest.mark.parametrize("address", SIGNED_IN)
def test_signed_in(api, sign_in, address):
    check(api, address, headers=sign_in())


@pytest.mark.parametrize("address", STAFF)
def test_staff(api, address):
    token = api.post("/api/v1/builder/staff-session", json={"ticket": "demo-staff"}).json()["token"]
    check(api, address, headers={"Authorization": f"StaffBearer {token}"})


def test_business(api, sign_in):
    headers = sign_in("b2b@example.com")
    check(api, "/b2b/profile", headers=headers)
    check(api, "/order/1006/invoice", headers=headers)
