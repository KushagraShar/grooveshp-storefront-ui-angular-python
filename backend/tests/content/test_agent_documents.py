"""What an agent reads of the platform storefront: `/llms.txt`, and the Markdown twin of any page."""

from collections.abc import Iterator

import pytest
import respx

from app.seo.llms_txt import llms_txt_files
from app.seo.markdown_twin import markdown_twin
from app.seo.site import Site
from app.settings import get_settings
from tests.commerce.samples import page_of
from tests.commerce.shop import Shop
from tests.content.documents import release

ORIGIN = "https://shop.test"
PAGE = """<html><head><title>Φορτιστές</title>
<meta name="description" content="Όλοι οι φορτιστές: 20W και πάνω">
<meta property="og:title" content="Φορτιστές"><meta property="og:updated_time" content="2026-12-01">
<script type="application/ld+json">{"@type": "ItemList", "name": "10\u00a0€"}</script>
<script type="application/ld+json">not data</script></head>
<body><nav>Μενού</nav><main><h1>Φορτιστές</h1>
<p>Δες <a href="/products/8/aurora">το Aurora</a> στα 10\u00a0€.</p></main>
</body></html>"""
TWIN = f"""---
title: Φορτιστές
description: "Όλοι οι φορτιστές: 20W και πάνω"
canonical_url: "{ORIGIN}/products"
last_updated: "2026-12-01"
meta:
  "og:title": Φορτιστές
---

> Index of every page on this site: [llms.txt]({ORIGIN}/llms.txt)

# Φορτιστές

Δες [το Aurora]({ORIGIN}/products/8/aurora) στα 10 €.

```json
{{"@type": "ItemList", "name": "10\\u00a0€"}}
```"""


@pytest.fixture
def platform(monkeypatch: pytest.MonkeyPatch, shop: Shop) -> Shop:
    """The platform's own storefront, the one store that offers these documents."""
    shop.configure(isPlatformStorefront=True, storeName="Platform", storeDescription="Everything\nfor a shop")
    shop.django.reply(
        lambda sent: release() if sent.path == "/builder/published" else {} if sent.path == "/redirects" else page_of()
    )
    monkeypatch.setattr(get_settings(), "ssr_origin", "http://ssr.test")
    monkeypatch.setattr(get_settings(), "ssr_secret", "secret")
    return shop


@pytest.fixture
def pages(platform: Shop) -> Iterator[respx.Route]:
    """The Angular server."""
    with respx.mock(assert_all_called=False) as router:
        yield router.route(host="ssr.test").respond(200, html=PAGE)


# --- the index ---


async def test_the_index_names_every_page_by_its_twin(platform: Shop) -> None:
    response = await platform.get("/llms.txt")

    assert (response.status_code, response.headers["content-type"]) == (200, "text/plain; charset=utf-8")
    assert response.headers["cache-control"] == "public, max-age=600, stale-while-revalidate=3600"
    assert response.text.startswith(f"# Platform\n\n> Everything for a shop\n\nCanonical Origin: {ORIGIN}/\n")
    lines = response.text.splitlines()
    assert f"- [/]({ORIGIN}/index.md)" in lines
    assert f"- [/products]({ORIGIN}/products.md)" in lines
    assert f"- [/en/products]({ORIGIN}/en/products.md)" in lines


async def test_an_index_with_a_page_missing_is_kept_by_no_one(platform: Shop) -> None:
    platform.django.reply({"detail": "down"}, 503)
    response = await platform.get("/llms.txt")
    assert (response.status_code, response.headers["retry-after"]) == (503, "300")


async def test_only_the_platform_offers_them(shop: Shop) -> None:
    shop.configure(isPlatformStorefront=False)
    shop.django.reply({})
    for path in ("/llms.txt", "/llms/_pages.txt", "/products.md"):
        assert (await shop.get(path)).status_code == 404


def test_a_long_index_is_split_into_files_an_agent_can_read() -> None:
    site = Site(url=ORIGIN, name="Platform", description="")
    routes = [f"/products/{index}/{'x' * 60}" for index in range(2500)]

    files = llms_txt_files(site, [ORIGIN + route for route in routes])

    assert max(map(len, files.values())) <= 80_000
    # Each file leads to the next, from the first to every page.
    reached, listed = set[str](), set[str]()
    ahead = ["/llms.txt"]
    while ahead:
        path = ahead.pop()
        reached.add(path)
        links = [line.rpartition("(")[2].rstrip(")") for line in files[path].splitlines() if line.startswith("- [")]
        addresses = [link.removeprefix(ORIGIN) for link in links]
        ahead += [address for address in addresses if address.startswith("/llms/")]
        listed |= {address.removesuffix(".md") for address in addresses if address.endswith(".md")}
    assert reached == set(files)
    assert listed == set(routes)


async def test_a_small_store_has_one_file(platform: Shop) -> None:
    assert (await platform.get("/llms/_pages.txt")).status_code == 404


# --- a page's twin ---


async def test_a_twin_is_the_page_as_a_visitor_gets_it(platform: Shop, pages: respx.Route) -> None:
    platform.sign_in()

    response = await platform.get("/products.md?page=2")

    assert (response.status_code, response.headers["content-type"]) == (200, "text/markdown; charset=utf-8")
    assert response.text == TWIN
    asked = pages.calls.last.request
    assert (asked.url.path, asked.url.query) == ("/products", b"page=2")
    # A signed-in visitor's own page is nobody else's to read.
    assert "nuxt-auth-session" not in asked.headers.get("cookie", "")


async def test_a_twin_names_its_page_and_is_kept_by_no_cache(platform: Shop, pages: respx.Route) -> None:
    headers = (await platform.get("/products.md")).headers
    assert (headers["cache-control"], headers["cdn-cache-control"]) == ("private, no-store", "no-store")
    assert f'<{ORIGIN}/products>; rel="canonical"' in headers["link"]
    assert f'<{ORIGIN}/llms.txt>; rel="describedby"' in headers["link"]


@pytest.mark.parametrize(("twin", "page"), [("/index.md", "/"), ("/en/index.md", "/en"), ("/v1.2.md", "/v1.2")])
async def test_finds_the_page_of_a_twin(platform: Shop, pages: respx.Route, twin: str, page: str) -> None:
    assert (await platform.get(twin)).status_code == 200
    assert pages.calls.last.request.url.path == page


@pytest.mark.parametrize("path", ["/api/x.md", "/_nuxt.md", "/logo.png.md"])
async def test_what_is_no_page_has_no_twin(platform: Shop, pages: respx.Route, path: str) -> None:
    assert (await platform.get(path)).status_code == 404
    assert not pages.called


async def test_a_missing_pages_twin_says_where_to_look(platform: Shop, pages: respx.Route) -> None:
    pages.respond(404, html=PAGE)
    response = await platform.get("/nowhere.md")
    assert (response.status_code, response.headers["content-type"]) == (404, "text/markdown; charset=utf-8")
    assert "No content is available at `/nowhere`." in response.text
    assert f"- [llms.txt]({ORIGIN}/llms.txt)" in response.text


@pytest.mark.parametrize(
    ("location", "twin"),
    [
        ("/products?page=2#top", "/products.md?page=2#top"),
        (f"{ORIGIN}/products", f"{ORIGIN}/products.md"),
        ("https://elsewhere.test/a", "https://elsewhere.test/a"),
        ("/files/a.pdf", "/files/a.pdf"),
    ],
)
async def test_a_redirect_leads_to_the_twin_of_its_target(
    platform: Shop, pages: respx.Route, location: str, twin: str
) -> None:
    pages.respond(302, headers={"location": location})
    response = await platform.get("/old.md")
    assert (response.status_code, response.headers["location"]) == (302, twin)


async def test_a_page_that_was_not_rendered_has_no_twin_yet(platform: Shop, pages: respx.Route) -> None:
    pages.respond(200, html="<html><body><app-root></app-root></body></html>")
    assert (await platform.get("/products.md")).status_code == 503


def test_a_twin_carries_only_so_much_data() -> None:
    data = [f'<script type="application/ld+json">{{"n": {index}}}</script>' for index in range(20)]
    large = f'<script type="application/ld+json">{{"n": "{"x" * 70_000}"}}</script>'

    twin = markdown_twin(f"<main>text</main>{large}{''.join(data)}", ORIGIN, "/")

    assert twin is not None
    assert twin.count("```json") == 16
    assert '{"n": 0}' in twin
    assert "xxx" not in twin
