"""What visitors see of the page builder: a published page with its links and its data, and the store's menus."""

import asyncio
from typing import Any

import httpx
import pytest

from app.builder.document_purge import move_builder_epoch
from app.schemas import django as schemas
from tests.commerce.samples import Json, sample
from tests.commerce.shop import Sent, Shop
from tests.content.documents import group, node, published_document, release, sections_of

PAGE = "/builder/published/about"
VIDEOS = [{"videoId": "AAAAAAAAAAA", "madeForKids": True}]
NEWEST = {"mode": "filter", "ordering": "newest", "limit": 4}


def published(page: Json) -> Json:
    return {"release": 3, "embeddedVideos": VIDEOS, "locale": "el", "theme": None, "groups": {}, "page": page}


def serve(shop: Shop, page: Json, **others: Any) -> None:
    """Django with this page; `others` are its answers to the reads whose path ends in their name."""
    answers = {"published": release(pages=("about",)), "content_page": {"results": []}, **others}

    def reply(sent: Sent) -> Any:
        if sent.path == PAGE:
            return published(page)
        answer = answers[sent.path.rpartition("/")[2].replace("-", "_")]
        return answer(sent) if callable(answer) else answer

    shop.django.reply(reply)


def about(**sections: Json) -> Json:
    return published_document("page:about", **sections)


async def draw(shop: Shop) -> Json:
    response = await shop.get("/api/builder/pages/about")
    assert response.status_code == 200, response.text
    return response.json()["page"]


# --- a page ---


async def test_asks_the_stores_backend_for_the_page(shop: Shop) -> None:
    serve(shop, about())

    await shop.get("/api/builder/pages/about", headers={"x-forwarded-host": "evil.example"})

    (sent,) = shop.django.requests
    assert (sent.path, sent.query) == (PAGE, {"locale": "el"})
    assert sent.headers["x-forwarded-host"] == "shop.test"


async def test_draws_each_section_in_the_pages_order_at_its_current_version(shop: Shop) -> None:
    words = node("rich_text@1", {"content": "<p>Λέξεις</p>", "onclick": "x()"})
    old_hero = node("hero_banner@1", {"heading": "Γεια", "ctaText": "Δείτε", "ctaLink": {"route": "/offers"}})
    page = {**about(b=old_hero, a=words), "order": ["a", "b"], "settings": {"seoTitle": "Για εμάς", "onclick": "x()"}}
    serve(shop, page)

    drawn = await draw(shop)

    assert [(section["id"], section["componentType"]) for section in drawn["sections"]] == [
        ("a", "rich_text"),
        ("b", "hero_banner"),
    ]
    assert all(section["embeddedVideos"] == VIDEOS for section in drawn["sections"])
    assert "onclick" not in drawn["sections"][0]["props"]
    assert drawn["sections"][1]["props"]["primaryButton"]["to"] == "/offers"
    assert drawn["settings"] == {"seoTitle": "Για εμάς"}


async def test_leaves_out_a_section_it_cannot_use(shop: Shop) -> None:
    serve(shop, about(good=node("rich_text@1", {"content": "<p>Ναι</p>"}), bad=node("no_such_block@1", {})))

    assert [section["id"] for section in (await draw(shop))["sections"]] == ["good"]

    assert any(line.get("node") == "bad" and line.get("reason") == "unknown_type" for line in shop.log)


async def test_a_page_the_store_has_not_built_is_no_failure(shop: Shop) -> None:
    shop.django.reply({"detail": "Not found.", "code": "page_not_published"}, 404)

    response = await shop.get("/api/builder/pages/products")

    assert (response.status_code, response.json()) == (200, {"page": None})
    assert not [line for line in shop.log if line["level"] in ("warn", "error")]


@pytest.mark.parametrize(
    ("answer", "status", "expected"),
    [
        ({"detail": "Not found.", "code": "not_found"}, 404, 404),
        ({"detail": "Internal server error."}, 500, 500),
        ({"nope": True}, 200, 422),
    ],
)
async def test_takes_no_failure_for_an_unbuilt_page(shop: Shop, answer: Json, status: int, expected: int) -> None:
    shop.django.reply(answer, status)
    assert (await shop.get("/api/builder/pages/about")).status_code == expected


@pytest.mark.parametrize("key", ["a%20b", "a.b", "x" * 65])
async def test_refuses_what_is_no_page_key(shop: Shop, key: str) -> None:
    assert (await shop.get(f"/api/builder/pages/{key}")).status_code == 400
    assert shop.django.requests == []


async def test_a_form_names_the_document_it_was_drawn_from(shop: Shop) -> None:
    form = node("form@1", {"purpose": "Για να απαντήσουμε"}, name=node("input@1", {"label": "Όνομα"}))
    plain = node("free_section@1", {}, text=node("text@1", {"content": "<p>Κείμενο</p>"}))
    asks = node("free_section@1", {}, box=node("container@1", {}, form=form))
    # A page the store has not built is drawn from its template.
    serve(shop, published_document("template:about", version=7, plain=plain, asks=asks))

    drawn = (await draw(shop))["sections"]

    assert [section.get("formSource") for section in drawn] == [None, {"document": "template:about", "version": 7}]


# --- its links ---


def linking(*links: Json) -> Json:
    """A page whose one section has a button to each of `links`."""
    buttons = {f"b{index}": node("button@1", {"label": f"{index}", "to": link}) for index, link in enumerate(links)}
    return about(words=node("free_section@1", {}, **buttons))


def record(kind: str, id_: object) -> Json:
    return {"ref": {"kind": kind, "id": id_}}


def addresses(page: Json) -> list[str | None]:
    return [element["part"].get("to") for element in page["sections"][0]["props"]["elements"]]


def link_reads(shop: Shop) -> list[Json]:
    return [sent.query for sent in shop.django.requests if sent.path == "/builder/link-targets"]


async def test_gives_each_link_the_address_its_page_has_now(shop: Shop) -> None:
    links = (
        {"href": "https://example.com/a"},
        {"route": "/offers"},
        record("product", 2),
        record("blogCategory", 5),
        record("page", "about"),
        record("contentPage", "faq"),
        record("product", 99),
    )
    serve(
        shop,
        linking(*links),
        link_targets={"product": {"2": "renamed"}, "blogCategory": {"5": "news"}},
        content_page={"results": [{"slug": "faq", "translatedLocales": ["el"]}]},
    )

    assert addresses(await draw(shop)) == [
        "https://example.com/a",
        "/offers",
        "/products/2/renamed",
        "/blog/category/5/news",
        "/about",
        "/info/faq",
        # A record Django no longer has.
        None,
    ]


async def test_takes_out_the_links_of_a_feature_that_is_off(shop: Shop) -> None:
    shop.switch_off("blog")
    serve(
        shop,
        linking({"route": "/blog"}, record("blogPost", 4), {"route": "/contact"}),
        link_targets={"blogPost": {"4": "guide"}},
    )
    assert addresses(await draw(shop)) == [None, None, "/contact"]


async def test_asks_for_every_slug_at_once_a_hundred_of_a_kind(shop: Shop) -> None:
    links = [record("category", 3), *(record("product", id_) for id_ in (*range(1, 102), 2))]
    serve(shop, linking(*links), link_targets={})

    await draw(shop)

    reads = link_reads(shop)
    assert sorted(len(read.get("product", "").split(",")) for read in reads) == [1, 100]
    assert [read["category"] for read in reads if "category" in read] == ["3"]
    assert not any("locale" in read for read in reads)


async def test_makes_no_read_for_links_that_name_no_record(shop: Shop) -> None:
    serve(shop, linking({"route": "/offers"}, {"href": "https://example.com"}))
    await draw(shop)
    assert shop.django.paths == [PAGE]


async def test_fails_instead_of_drawing_a_page_without_its_links(shop: Shop) -> None:
    serve(shop, linking(record("product", 2)), link_targets=httpx.Response(500, json={"detail": "down"}))
    assert (await shop.get("/api/builder/pages/about")).status_code >= 500

    serve(shop, linking(record("product", 2)), link_targets={"product": {"2": 5}})
    assert (await shop.get("/api/builder/pages/about")).status_code == 422


# --- its data ---


def products(*ids: int) -> Json:
    return {"count": len(ids), "results": [sample(schemas.Product, id=id_) for id_ in ids]}


def slider(**settings: Any) -> Json:
    return about(rail=node("products_slider@5", settings))


def product_reads(shop: Shop) -> list[Sent]:
    return [sent for sent in shop.django.requests if sent.path == "/product"]


async def test_lists_the_products_of_a_rule_as_the_store_sees_them(shop: Shop) -> None:
    rule = {"mode": "filter", "categories": [4, 2], "ordering": "discounted", "limit": 6}
    serve(shop, slider(products=rule), product=products(3, 5))

    page = await draw(shop)

    shown = page["sections"][0]["props"]["products"]
    assert (shown["status"], [product["id"] for product in shown["items"]]) == ("ok", [3, 5])
    (read,) = product_reads(shop)
    assert read.headers["x-forwarded-host"] == "shop.test"
    assert (
        read.query.items()
        >= {
            "pageSize": "6",
            "ordering": "-announcedDiscountPercent",
            "onOffer": "true",
            "category": "2_4",
            "languageCode": "el",
        }.items()
    )


async def test_reads_every_product_a_page_names_in_one_call(shop: Shop) -> None:
    page = about(
        rail=node("products_slider@5", {"products": {"mode": "picked", "ids": [9, 4]}}),
        hero=node("hero_showcase@1", {"heading": "Νέο", "product": 7}),
    )
    serve(shop, page, product=products(4, 7, 9))

    rail, hero = (await draw(shop))["sections"]

    assert [product["id"] for product in rail["props"]["products"]["items"]] == [9, 4]
    assert (hero["props"]["product"]["status"], hero["props"]["product"]["value"]["id"]) == ("ok", 7)
    (read,) = product_reads(shop)
    assert (read.query["id_In"], read.query["pageSize"]) == ("4,7,9", "3")


async def test_leaves_out_a_band_with_nothing_to_show(shop: Shop) -> None:
    serve(shop, slider(products=NEWEST), product=products())
    page = await draw(shop)
    assert page["sections"] == []
    assert "readFailed" not in page


async def test_asks_a_store_without_a_catalogue_for_no_product(shop: Shop) -> None:
    shop.switch_off("catalogue")
    serve(shop, slider(products=NEWEST))
    assert (await draw(shop))["sections"] == []
    assert product_reads(shop) == []


async def test_keeps_a_band_whose_read_failed_and_says_so(shop: Shop) -> None:
    serve(shop, slider(products=NEWEST), product=httpx.Response(500, json={"detail": "down"}))

    page = await draw(shop)

    expected = {"status": "failed", "items": [], "total": 0, "descriptor": NEWEST}
    assert page["sections"][0]["props"]["products"] == expected
    assert page["readFailed"] is True
    assert any(line.get("source") == "product" for line in shop.log)


# --- the menus ---


def link(label: str, **target: Any) -> Json:
    return node("nav_link@1", {"label": label, **target})


HEADER = node(
    "header_menu@1",
    {},
    products=link("Προϊόντα", route="/products"),
    about=link("Σχετικά", page="about"),
    terms=link("Όροι", contentPage="terms"),
)
FOOTER = node(
    "footer_menu@1",
    {},
    company=node("footer_column@1", {"label": "Εταιρεία"}, about=link("Σχετικά", page="about")),
    shop=node("footer_column@1", {"label": "Κατάστημα"}, all=link("Όλα", route="/products")),
)
TERMS = {"results": [{"slug": "terms", "translatedLocales": ["el"]}]}
DOWN = httpx.Response(503, json={"detail": "down"})


def serve_menus(
    shop: Shop,
    *,
    pages: tuple[str, ...] = ("about",),
    content_page: Any = TERMS,
    link_targets: Any = None,
    **groups: Json,
) -> None:
    outline = release(
        pages=pages, groups=groups or {"header": group("header", HEADER), "footer": group("footer", FOOTER)}
    )
    answers = {"/builder/published": outline, "/content-page": content_page, "/builder/link-targets": link_targets}

    def reply(sent: Sent) -> Any:
        answer = answers[sent.path]
        return answer(sent) if callable(answer) else answer

    shop.django.reply(reply)


async def menus(shop: Shop, status: int = 200) -> httpx.Response:
    response = await shop.get("/api/builder/navigation")
    assert response.status_code == status, response.text
    return response


def linked(menu: list[Json]) -> list[tuple[str, str]]:
    return [(entry["label"], entry["to"]) for entry in menu]


async def test_answers_the_menus_as_the_links_the_chrome_reads(shop: Shop) -> None:
    serve_menus(shop)

    navigation = (await menus(shop)).json()

    assert navigation == {
        "header": [
            {"nodeId": "products", "label": "Προϊόντα", "to": "/products"},
            {"nodeId": "about", "label": "Σχετικά", "to": "/about"},
            {"nodeId": "terms", "label": "Όροι", "to": "/terms-of-use"},
        ],
        "footer": [
            {
                "nodeId": "company",
                "label": "Εταιρεία",
                "children": [{"nodeId": "about", "label": "Σχετικά", "to": "/about"}],
            },
            {
                "nodeId": "shop",
                "label": "Κατάστημα",
                "children": [{"nodeId": "all", "label": "Όλα", "to": "/products"}],
            },
        ],
        "nodes": {"header": "menu", "footer": "menu"},
    }


async def test_hides_the_links_that_lead_nowhere_and_a_column_left_empty(shop: Shop) -> None:
    serve_menus(shop, pages=(), content_page={"results": []})

    navigation = (await menus(shop)).json()

    assert linked(navigation["header"]) == [("Προϊόντα", "/products")]
    assert [(column["label"], column["place"]) for column in navigation["footer"]] == [("Κατάστημα", 1)]


async def test_brings_the_drawing_of_an_icon_the_app_does_not_hold(shop: Shop) -> None:
    cake = node("nav_link@3", {"label": "Γλυκά", "to": {"route": "/products"}, "icon": "i-lucide-cake"})
    unknown = node("nav_link@3", {"label": "Άλλα", "to": {"route": "/contact"}, "icon": "i-lucide-no-such-icon"})
    serve_menus(shop, header=group("header", node("header_menu@1", {}, cake=cake, unknown=unknown)))

    navigation = (await menus(shop)).json()

    assert [entry.get("icon") for entry in navigation["header"]] == ["i-lucide-cake", None]
    assert list(navigation["icons"]) == ["lucide:cake"]
    assert navigation["icons"]["lucide:cake"]["body"].startswith("<")


async def test_a_menu_the_store_has_not_built_is_absent(shop: Shop) -> None:
    serve_menus(shop, header=group("header", HEADER))
    navigation = (await menus(shop)).json()
    assert navigation.keys() == {"header", "nodes"}


async def test_leaves_out_a_menu_it_cannot_use(shop: Shop) -> None:
    serve_menus(shop, header=group("header", node("no_such_menu@1", {})))
    assert (await menus(shop)).json() == {}
    assert any(line.get("reason") == "unknown_type" for line in shop.log)


async def test_hides_the_links_of_a_feature_that_is_off(shop: Shop) -> None:
    shop.switch_off("blog")
    header = node("header_menu@1", {}, blog=link("Blog", route="/blog"), contact=link("Επικοινωνία", route="/contact"))
    serve_menus(shop, header=group("header", header))
    assert linked((await menus(shop)).json()["header"]) == [("Επικοινωνία", "/contact")]


async def test_draws_the_stores_own_sections_around_its_menus(shop: Shop) -> None:
    def words(text: str) -> Json:
        return node("free_section@1", {"heading": text})

    # A page's body has no place around the menus, and a later build's section cannot be drawn.
    refused = {"body": node("rich_text@1", {"content": "<p>Όχι</p>"}), "newer": node("free_section@99", {})}
    header = published_document("group:header", top=words("Πάνω"), menu=HEADER, under=words("Κάτω"))
    footer = published_document("group:footer", one=words("Ένα"), two=words("Δύο"), **refused, menu=FOOTER)
    serve_menus(shop, header=header, footer=footer)

    navigation = (await menus(shop)).json()

    places = {
        place: [drawn["id"] for drawn in sections_of(navigation, place)]
        for place in navigation
        if place[6:] in ("Above", "Below")
    }
    assert places == {"headerAbove": ["top"], "headerBelow": ["under"], "footerAbove": ["one", "two"]}
    assert (len(navigation["header"]), len(navigation["footer"])) == (3, 2)


async def test_a_form_around_a_menu_names_the_document_of_its_group(shop: Shop) -> None:
    form = node(
        "form@1", {"name": "Ερώτηση", "purpose": "Για να απαντήσουμε."}, email=node("input@1", {"label": "Email"})
    )
    footer = published_document("group:footer", version=5, asks=node("free_section@1", {}, form=form), menu=FOOTER)
    serve_menus(shop, footer=footer)

    (asks,) = (await menus(shop)).json()["footerAbove"]

    assert asks["formSource"] == {"document": "group:footer", "version": 5}


async def test_gives_a_link_to_a_record_its_address(shop: Shop) -> None:
    def to(label: str, kind: str, id_: int) -> Json:
        return node("nav_link@3", {"label": label, "to": record(kind, id_)})

    header = node(
        "header_menu@1",
        {},
        a=to("Powerbank", "product", 2),
        b=to("Κατηγορία", "category", 3),
        c=to("Gone", "product", 99),
    )
    slugs = {"product": {"2": "mini-powerbank"}, "category": {"3": "powerbank"}}
    serve_menus(shop, header=group("header", header), link_targets=slugs)

    navigation = (await menus(shop)).json()

    assert linked(navigation["header"]) == [
        ("Powerbank", "/products/2/mini-powerbank"),
        ("Κατηγορία", "/products/category/3/powerbank"),
    ]
    assert link_reads(shop) == [{"product": "2,99", "category": "3"}]
    assert "/content-page" not in shop.django.paths


# --- what of the menus is kept ---


async def test_keeps_the_menus_until_a_release_purges_them(shop: Shop) -> None:
    serve_menus(shop)
    await menus(shop)
    asked = len(shop.django.requests)
    await menus(shop)
    assert len(shop.django.requests) == asked


async def test_keeps_no_menus_that_were_read_while_a_purge_landed(shop: Shop) -> None:
    """The purge after a product's change drops the slugs first: menus drawn from the old ones must not outlive it."""
    purges = []

    def slugs(_: Sent) -> Json:
        if not purges:
            purges.append(asyncio.ensure_future(move_builder_epoch("shop.test")))
        return {"product": {"2": f"slug-{len(link_reads(shop))}"}}

    header = node("header_menu@1", {}, a=node("nav_link@3", {"label": "Powerbank", "to": record("product", 2)}))
    serve_menus(shop, header=group("header", header), link_targets=slugs)

    overtaken, fresh = await menus(shop), await menus(shop)

    assert overtaken.headers["cache-control"] == "no-store"
    assert fresh.headers.get("cache-control") != "no-store"
    assert linked(fresh.json()["header"]) == [("Powerbank", "/products/2/slug-2")]


async def test_fails_instead_of_hiding_the_wrong_links(shop: Shop) -> None:
    serve_menus(shop, content_page=DOWN)
    await menus(shop, 502)


async def test_answers_the_menus_without_a_section_whose_read_failed(shop: Shop) -> None:
    """A button to a product is asked for by the section alone: no link of a menu names one."""
    button = node("button@1", {"label": "Δες το", "to": record("product", 7)})
    footer = published_document("group:footer", words=node("free_section@1", {}, buy=button), menu=FOOTER)
    serve_menus(shop, header=group("header", HEADER), footer=footer, link_targets=DOWN)

    response = await menus(shop)

    navigation = response.json()
    assert (len(navigation["header"]), len(navigation["footer"])) == (3, 2)
    assert "footerAbove" not in navigation
    assert navigation["readFailed"] is True
    assert response.headers["cache-control"] == "no-store"
    assert [line["group"] for line in shop.logged("builder:group-sections")] == ["footer"]
