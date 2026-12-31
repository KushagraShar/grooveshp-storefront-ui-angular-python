"""Pages drawn as if some drafts were released: the editor's preview, and the links that share one."""

from typing import Any

import httpx
import pytest

from app.schemas import django as schemas
from tests.commerce.samples import Json, sample
from tests.commerce.shop import Sent, Shop
from tests.content.conftest import STAFF_TOKEN
from tests.content.documents import group, node, published_document, release, sections_of

TOKEN = "share-token-for-tests-0000"
COPY: Json = {"draft": {"sections": {}, "order": []}, "i18n": {}}
HOME_AND_HEADER = {"template:home": COPY, "group:header": COPY}
VIDEOS = [{"videoId": "AAAAAAAAAAA", "madeForKids": True}]

HERO = node(
    "hero_banner@1",
    {"heading": "Καλώς ήρθατε", "ctaText": "Δείτε", "ctaLink": {"ref": {"kind": "page", "id": "about"}}},
)
FORM = node("form@1", {"name": "Ερώτηση", "purpose": "Για να απαντήσουμε."}, email=node("input@1", {"label": "Email"}))


def resolved(page: Json | None = None, **groups: Json) -> Json:
    """What Django makes of the drafts: a page and the store's groups, each as a release holds it."""
    return {
        "release": 4,
        "embeddedVideos": VIDEOS,
        "locale": "el",
        "theme": None,
        "page": page or published_document("template:home", version=0, hero=HERO),
        "groups": groups,
    }


def serve(shop: Shop, answer: Any, *, pages: tuple[str, ...] = ()) -> None:
    """Django: what it resolves, the release's outline, the store's content pages and its media library."""
    asset = sample(schemas.ResolvedAsset, id=12)

    def reply(sent: Sent) -> Any:
        if sent.path.startswith("/builder/preview-media/") or sent.path == "/builder/media/staff-resolve":
            return {"results": [asset]}
        if sent.path.startswith("/builder/preview/"):
            return answer
        if sent.path == "/builder/published":
            return release(pages=pages)
        assert sent.path == "/content-page", sent.path
        return {"results": []}

    shop.django.reply(reply)


async def preview(shop: Shop, documents: Json | None = None, **options: Any) -> httpx.Response:
    return await shop.post("/api/builder/preview", {"documents": documents or HOME_AND_HEADER}, **options)


def sent_to(shop: Shop, path: str) -> list[Sent]:
    return [sent for sent in shop.django.requests if sent.path == path]


# --- the editor's preview ---


async def test_asks_django_to_resolve_the_copies_as_the_staff_member(staff: Shop) -> None:
    serve(staff, resolved())

    response = await preview(staff, headers={"x-forwarded-host": "evil.example"})

    assert (response.status_code, response.headers["cache-control"]) == (200, "private, no-store")
    (sent,) = sent_to(staff, "/builder/preview/resolve")
    assert (sent.method, sent.body) == ("POST", {"pageKey": "home", "locale": "el", "documents": HOME_AND_HEADER})
    assert sent.headers["authorization"] == f"StaffBearer {STAFF_TOKEN}"
    assert sent.headers["x-forwarded-host"] == "shop.test"


async def test_draws_the_copies_as_a_release_of_them_would_be_drawn(staff: Shop) -> None:
    header = group(
        "header", node("header_menu@1", {}, link=node("nav_link@1", {"label": "Πρόχειρο", "route": "/products"}))
    )
    footer = published_document("group:footer", version=0, words=node("free_section@1", {"heading": "Ένα"}))
    serve(staff, resolved(header=header, footer=footer), pages=("about",))

    drawn = (await preview(staff)).json()

    (hero,) = drawn["pages"]["template:home"]["sections"]
    assert (hero["id"], hero["componentType"], hero["embeddedVideos"]) == ("hero", "hero_banner", VIDEOS)
    assert hero["props"]["heading"] == "Καλώς ήρθατε"
    assert hero["props"]["primaryButton"] == {"nodeId": "hero-primaryButton", "label": "Δείτε", "to": "/about"}
    (link,) = drawn["navigation"]["header"]
    assert (link["label"], link["to"]) == ("Πρόχειρο", "/products")
    (words,) = drawn["navigation"]["footerAbove"]
    assert (words["id"], words["embeddedVideos"]) == ("words", VIDEOS)


async def test_hides_a_link_to_a_page_that_is_not_published(staff: Shop) -> None:
    serve(staff, resolved())
    (hero,) = (await preview(staff)).json()["pages"]["template:home"]["sections"]
    assert "to" not in hero["props"]["primaryButton"]


async def test_a_button_of_the_checkout_has_nothing_to_add_to_the_cart(staff: Shop) -> None:
    # Django would be asked for the product: this one answers none, and the test fails on it.
    button = node("button@1", {"label": "Στο καλάθι", "action": {"kind": "addToCart", "product": 7}})
    band = {
        **node("cta_banner@5", {"title": "Πάρε κι αυτό"}),
        "blocks": {"band-primaryButton": button},
        "blockOrder": ["band-primaryButton"],
    }
    serve(staff, resolved(published_document("template:checkout", version=0, band=band)))

    page = (await preview(staff, {"template:checkout": COPY})).json()["pages"]["template:checkout"]

    assert page["sections"][0]["props"]["primaryButton"]["action"] == {"kind": "addToCart"}
    assert "readFailed" not in page


async def test_shows_an_image_nobody_has_published_and_keeps_it_in_no_cache(staff: Shop) -> None:
    picture = node("free_section@1", {}, picture=node("image@1", {"image": 12}))
    serve(staff, resolved(published_document("template:home", version=0, band=picture)))

    first, second = await preview(staff), await preview(staff)

    assert '"id":12' in first.text
    assert first.json() == second.json()
    reads = sent_to(staff, "/builder/media/staff-resolve")
    assert [read.query["ids"] for read in reads] == ["12", "12"]
    assert reads[0].headers["authorization"] == f"StaffBearer {STAFF_TOKEN}"


@pytest.mark.parametrize(
    "documents",
    [
        {"group:header": COPY},
        {"template:home": COPY, "page:about": COPY},
        {"template:home": COPY, "nope": COPY},
        {"template:home": COPY, **{f"group:{name}": COPY for name in ("header", "mobile", "footer", "extra")}},
        {"template:home": {"draft": {"sections": {}}}},
    ],
)
async def test_refuses_what_is_not_one_page_and_its_groups(staff: Shop, documents: Json) -> None:
    assert (await preview(staff, documents)).status_code == 400
    assert staff.django.requests == []


async def test_previews_nothing_for_a_visitor(shop: Shop) -> None:
    response = await preview(shop)
    assert (response.status_code, response.headers["cache-control"]) == (401, "private, no-store")
    assert shop.django.requests == []


# --- a share link ---


async def test_a_share_link_opens_with_its_token_alone(shop: Shop) -> None:
    serve(shop, resolved())

    response = await shop.get(f"/api/builder/shared/{TOKEN}?page=home")

    assert response.status_code == 200
    (hero,) = response.json()["pages"]["page:home"]["sections"]
    assert (hero["componentType"], hero["props"]["heading"]) == ("hero_banner", "Καλώς ήρθατε")
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["x-robots-tag"] == "noindex, nofollow"
    (sent,) = sent_to(shop, f"/builder/preview/{TOKEN}/home")
    assert sent.query == {"locale": "el"}
    assert "authorization" not in sent.headers


async def test_a_share_link_reads_its_images_with_its_token(shop: Shop) -> None:
    picture = node("free_section@1", {}, picture=node("image@1", {"image": 12}))
    serve(shop, resolved(published_document("template:home", version=0, band=picture)))

    response = await shop.get(f"/api/builder/shared/{TOKEN}?page=home")

    assert '"id":12' in response.text
    (read,) = sent_to(shop, f"/builder/preview-media/{TOKEN}")
    assert read.query["ids"] == "12"
    assert "authorization" not in read.headers


@pytest.mark.parametrize("address", ["abc?page=home", f"{TOKEN}?page=../admin", TOKEN])
async def test_refuses_an_address_that_is_no_share_link(shop: Shop, address: str) -> None:
    assert (await shop.get(f"/api/builder/shared/{address}")).status_code == 400
    assert shop.django.requests == []


async def test_an_expired_link_says_so_and_stays_out_of_search_engines(shop: Shop) -> None:
    expired = {"detail": "This link has expired.", "code": "preview_link_expired"}
    shop.django.reply(expired, 404)

    response = await shop.get(f"/api/builder/shared/{TOKEN}?page=home")

    assert (response.status_code, response.json()) == (404, expired)
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["x-robots-tag"] == "noindex, nofollow"


# --- both ---


async def test_a_draft_form_around_the_page_names_no_document_to_answer(staff: Shop) -> None:
    """An answer names the published document its form was drawn from, and a draft is none."""
    asks = node("free_section@1", {}, form=FORM)
    groups = {
        name: published_document(f"group:{name}", version=0, asks=asks, menu=node(f"{name}_menu@1", {}))
        for name in ("header", "footer")
    }
    serve(staff, resolved(**groups))

    answers = [await preview(staff), await staff.get(f"/api/builder/shared/{TOKEN}?page=home")]

    for navigation in (answer.json()["navigation"] for answer in answers):
        drawn = sections_of(navigation, "headerAbove", "footerAbove")
        assert [section["id"] for section in drawn] == ["asks", "asks"]
        assert not any("formSource" in section for section in drawn)
