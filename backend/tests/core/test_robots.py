"""What search engines are told of an answer: the rule of its address, and where a page says otherwise."""

import httpx
import pytest

from app.core.robots import INDEXED, NOT_INDEXED, robots_rule_of
from app.settings import Settings
from tests.core.site import Upstreams, Visitor, html

META = f'<meta name="robots" content="{NOT_INDEXED}">'


@pytest.mark.parametrize(
    ("path", "rule"),
    [
        *((path, INDEXED) for path in ("/", "/en", "/products/1/a", "/en/blog", "/accounting", "/cookies-policy")),
        *((path, NOT_INDEXED) for path in ("/cart", "/en/cart", "/checkout", "/account", "/en/account/orders")),
        *((path, NOT_INDEXED) for path in ("/search", "/feedback/token", "/_builder", "/newsletter/confirm")),
    ],
)
def test_the_rule_goes_by_the_address(path: str, rule: str) -> None:
    assert robots_rule_of(path) == rule


@pytest.mark.parametrize("path", ["/", "/products/1/a?page=2", "/en/cart?x=1", "/search"])
async def test_the_angular_server_is_told_the_rule_the_header_states(
    visitor: Visitor, site: Upstreams, path: str
) -> None:
    response = await visitor.get(path)
    (context,) = site.contexts
    assert context["robots"] == response.headers["x-robots-tag"] == robots_rule_of(path.partition("?")[0])
    # The app writes the tag of its own pages.
    assert 'name="robots"' not in response.text


@pytest.mark.parametrize(
    ("query", "rule"),
    [("", INDEXED), ("?path=/en/cart", NOT_INDEXED), ("?path=/blog", INDEXED), ("?path=elsewhere", INDEXED)],
)
async def test_a_browser_without_a_rendered_page_is_told_it_too(visitor: Visitor, query: str, rule: str) -> None:
    response = await visitor.get(f"/api/_context{query}")
    assert response.json()["robots"] == rule
    assert "x-robots-tag" not in response.headers


@pytest.mark.parametrize("path", ["/", "/a/page/of/one/visitor"])
async def test_a_page_that_states_its_own_rule_keeps_it(visitor: Visitor, site: Upstreams, path: str) -> None:
    """Rendered for its visitor, or kept and replayed: `/` is asked for twice and rendered once."""
    site.render = lambda _: html(x_robots_tag="noindex")
    for _ in range(2):
        response = await visitor.get(path)
        assert response.headers.get_list("x-robots-tag") == ["noindex"]
    assert robots_rule_of(path) == INDEXED


async def test_a_failure_the_app_finds_itself_is_not_indexed(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: html("no such product", status=404, x_robots_tag=INDEXED)
    response = await visitor.get("/products/1/gone")
    assert (response.status_code, response.headers.get_list("x-robots-tag")) == (404, [NOT_INDEXED])
    assert response.text.count(META) == 1


async def test_a_failure_of_this_server_is_not_indexed(visitor: Visitor) -> None:
    response = await visitor.load("/products/1/a", host="nobody.test")
    assert (response.status_code, response.headers.get_list("x-robots-tag")) == (404, [NOT_INDEXED])
    assert response.text.count(META) == 1


async def test_nor_is_one_that_no_page_can_be_rendered_for(
    visitor: Visitor, site: Upstreams, settings: Settings
) -> None:
    def refuse(_: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused")

    site.render = refuse
    plain = await visitor.load("/", host="nobody.test")
    assert (plain.status_code, plain.text) == (404, "404 Store not found")
    assert plain.headers.get_list("x-robots-tag") == [NOT_INDEXED]

    settings.browser_dir.mkdir(parents=True)
    (settings.browser_dir / "index.csr.html").write_text("<html><head></head><body>app</body></html>", "utf-8")
    from app.gateway import ssr

    ssr._browser_document.cache_clear()
    failed = await visitor.load("/", host="nobody.test")
    assert (failed.status_code, META in failed.text) == (404, True)
    # The page itself is fine and only not rendered: the browser draws it.
    drawn = await visitor.load("/")
    assert (drawn.status_code, META in drawn.text) == (200, False)
    assert drawn.headers["x-robots-tag"] == INDEXED
    ssr._browser_document.cache_clear()


async def test_a_redirect_in_place_of_a_missing_page_has_its_addresss_rule(visitor: Visitor, site: Upstreams) -> None:
    site.answers["/redirects"] = {"/old": {"to": "/new", "permanent": True}}
    site.render = lambda _: html(status=404)
    response = await visitor.get("/old")
    assert (response.status_code, response.headers["location"]) == (301, "/new")
    assert response.headers.get_list("x-robots-tag") == [INDEXED]


@pytest.mark.parametrize("path", ["/api/_context", "/robots.txt"])
async def test_the_api_and_the_robots_file_state_none(visitor: Visitor, path: str) -> None:
    assert "x-robots-tag" not in (await visitor.get(path)).headers
