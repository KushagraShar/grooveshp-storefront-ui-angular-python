"""What the mock does when a visitor acts, and that two runs of it are the same."""

from io import BytesIO

import pytest
from PIL import Image

from mock_django.domain.identity import CODE, PASSWORD, RESET_KEY

from .contract import problems

API = "/api/v1"
AUTH = "/_allauth/app/v1"
DELIVERY = {"countryId": "GR", "payWayId": 1, "shippingProviderCode": "acs", "shippingKind": "home_delivery"}
SHOPPER = {
    "firstName": "Μαρία",
    "lastName": "Παπαδοπούλου",
    "email": "guest@example.com",
    "phone": "+306900000000",
    "street": "Τσιμισκή",
    "streetNumber": "100",
    "city": "Θεσσαλονίκη",
    "zipcode": "54622",
    "legalDocuments": [],
}


def call(api, method: str, path: str, status: int, **options):
    """A call that must answer `status`, with a body that fits the contract."""
    answer = api.request(method, API + path, **options)
    assert answer.status_code == status, answer.text
    body = answer.json() if answer.content else None
    assert problems(method, (API + path).partition("?")[0], status, body) == []
    return body


def filled_cart(api):
    """A new guest's cart, and the header that names it from then on."""
    added = call(api, "POST", "/cart/item", 201, json={"product": 1, "quantity": 2})
    return {"X-Cart-Id": added["cart"]["uuid"]}


@pytest.fixture
def cart(api):
    return filled_cart(api)


def order(api, headers, **choices):
    body = {**SHOPPER, **DELIVERY, **choices}
    quote = call(api, "POST", "/cart/quote", 200, json=DELIVERY | choices, headers=headers)
    shown = {"expectedTotal": quote["expectedTotal"], "expectedCartDigest": quote["cartDigest"]}
    return call(api, "POST", "/order", 201, json=body | shown, headers=headers)


def test_two_runs_are_the_same_and_reset_forgets(api):
    def run():
        cart = filled_cart(api)
        return cart, order(api, cart), call(api, "GET", "/product", 200)

    first = run()
    assert run() != first
    api.post("/__reset")
    assert run() == first


def test_a_guest_buys_and_pays_by_card(api, cart):
    placed = order(api, cart, payWayId=3)
    address = {"successUrl": "http://localhost/ok?s={CHECKOUT_SESSION_ID}", "cancelUrl": "http://localhost/cart"}
    path = f"/order/{placed['id']}/create_checkout_session?uuid={placed['uuid']}"
    checkout = call(api, "POST", path, 200, json=address)
    assert "Mock payment page" in api.get(checkout["checkoutUrl"]).text
    paid = api.get(f"/pay/{checkout['sessionId']}/settle", follow_redirects=False)
    assert paid.headers["location"] == f"http://localhost/ok?s={checkout['sessionId']}"
    assert call(api, "GET", f"/order/uuid/{placed['uuid']}", 200)["paymentStatus"] == "COMPLETED"
    assert call(api, "GET", "/cart", 200, headers=cart)["items"] == []


def test_home_delivery_needs_no_carrier(api, cart):
    """The checkout leaves the choice of the carrier to the API."""
    placed = order(api, cart, shippingProviderCode=None)
    assert (placed["shippingCarrier"], placed["deliveryMethod"]["kind"]) == ("acs", "home_delivery")


def test_an_order_at_an_old_price_is_refused(api, cart):
    quote = call(api, "POST", "/cart/quote", 200, json=DELIVERY, headers=cart)
    call(api, "POST", "/cart/item", 201, json={"product": 5}, headers=cart)
    shown = {"expectedTotal": quote["expectedTotal"], "expectedCartDigest": quote["cartDigest"]}
    answer = api.post(f"{API}/order", json=SHOPPER | DELIVERY | shown, headers=cart)
    assert (answer.status_code, answer.json()["code"]) == (409, "cart_changed")


def test_a_coupon_lowers_the_price(api, cart):
    before = call(api, "GET", "/cart", 200, headers=cart)["payableTotal"]
    after = call(api, "POST", "/cart/coupon", 200, json={"code": "welcome10"}, headers=cart)["payableTotal"]
    assert after == pytest.approx(before * 0.9, abs=0.01)
    assert api.post(f"{API}/cart/coupon", json={"code": "NOPE"}, headers=cart).status_code == 400


def test_filters_search_and_pages_of_products(api):
    page = call(api, "GET", "/product?page_size=5&page=2&ordering=effective_price", 200)
    assert (page["count"], len(page["results"])) == (24, 5)
    prices = [row["effectivePrice"] for row in page["results"]]
    assert prices == sorted(prices)
    found = call(api, "GET", "/search/product?query=φορτιστης&language_code=el", 200)
    assert found["results"], "a search without accents finds the word with them"


def test_sign_in_with_a_second_factor(api):
    answer = api.post(f"{AUTH}/auth/login", json={"email": "mfa@example.com", "password": PASSWORD})
    waiting = {row["id"] for row in answer.json()["data"]["flows"] if row.get("is_pending")}
    assert (answer.status_code, waiting) == (401, {"mfa_authenticate"})
    session = {"X-Session-Token": answer.json()["meta"]["session_token"]}
    assert api.post(f"{AUTH}/auth/2fa/authenticate", json={"code": "000000"}, headers=session).status_code == 400
    done = api.post(f"{AUTH}/auth/2fa/authenticate", json={"code": CODE}, headers=session)
    assert (done.status_code, done.json()["meta"]["is_authenticated"]) == (200, True)


def test_sign_up_verify_and_reset_the_password(api):
    account = {"email": "someone@example.com", "password": "a-long-password"}
    waiting = api.post(f"{AUTH}/auth/signup", json=account)
    assert waiting.status_code == 401
    session = {"X-Session-Token": waiting.json()["meta"]["session_token"]}
    assert api.post(f"{AUTH}/auth/email/verify", json={"key": CODE}, headers=session).status_code == 200
    asked = api.post(f"{AUTH}/auth/password/request", json={"email": "demo@example.com"})
    assert asked.status_code == 200
    new = {"key": RESET_KEY, "password": "another-password"}
    assert api.post(f"{AUTH}/auth/password/reset", json=new).status_code == 200
    log_in = {"email": "demo@example.com", "password": "another-password"}
    assert api.post(f"{AUTH}/auth/login", json=log_in).status_code == 200


def test_the_editor_saves_and_publishes(api):
    token = call(api, "POST", "/builder/staff-session", 200, json={"ticket": "demo-staff"})["token"]
    staff = {"Authorization": f"StaffBearer {token}"}
    path = "/builder/documents/page:our-story"
    page = call(api, "GET", path, 200, headers=staff)
    first = page["draft"]["order"][0]
    draft = {**page["draft"], "order": [first], "sections": {first: page["draft"]["sections"][first]}}
    body = {"draft": draft, "i18n": page["i18n"]}
    saved = call(api, "PUT", f"{path}/draft", 200, json=body, headers={**staff, "If-Match": "1"})
    assert saved["hasUnpublishedChanges"]
    assert api.put(f"{API}{path}/draft", json=body, headers={**staff, "If-Match": "1"}).status_code == 409
    assert len(call(api, "GET", "/builder/published/our-story", 200)["page"]["order"]) > 1
    release = {"documents": ["page:our-story"], "revisions": {"page:our-story": saved["draftRevision"]}}
    call(api, "POST", "/builder/publish", 201, json=release, headers=staff)
    assert call(api, "GET", "/builder/published/our-story", 200)["page"]["order"] == [first]


def test_a_picture_is_uploaded_once(api):
    token = call(api, "POST", "/builder/staff-session", 200, json={"ticket": "demo-staff"})["token"]
    staff = {"Authorization": f"StaffBearer {token}"}
    content = BytesIO()
    Image.new("RGB", (320, 200), "red").save(content, "PNG")
    files = {"file": ("red.png", content.getvalue(), "image/png")}
    stored = [call(api, "POST", "/builder/media", 201, files=files, headers=staff) for _ in range(2)]
    assert [(row["width"], row["duplicate"]) for row in stored] == [(320, False), (320, True)]


def test_pictures_have_the_size_and_the_format_asked_for(api):
    size = "320/240/cover/attention/transparent/5/80.webp"
    answer = api.get(f"/media_stream-image/media/grooveshop/uploads/products/aurora.jpg/{size}")
    with Image.open(BytesIO(answer.content)) as image:
        assert (image.size, image.format) == ((320, 240), "WEBP")


def test_what_is_not_mocked_says_so(api):
    answer = api.get(f"{API}/builder/brain/search")
    assert answer.status_code == 404
    assert answer.json()["detail"].startswith("The mock has no")
