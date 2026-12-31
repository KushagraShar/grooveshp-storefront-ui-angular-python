"""Addresses that lead elsewhere before any page is rendered, and the few files a store answers by itself."""

import pytest

from app.settings import get_settings
from app.shared.constants.builder_editor import BUILDER_PRIVATE_ROUTE
from tests.core.site import HOST, OTHER_HOST, Upstreams, Visitor, html

ALIAS = "alias.test"


@pytest.fixture
def alias(site: Upstreams) -> str:
    """A second domain of the store."""
    site.stores[ALIAS] = site.stores[HOST]
    return ALIAS


async def test_www_is_no_address_of_its_own(visitor: Visitor, site: Upstreams) -> None:
    response = await visitor.get("/products?page=2", host="www.shop.test")
    assert (response.status_code, response.headers["location"]) == (301, "https://shop.test/products?page=2")
    assert site.lookups == []


# --- the primary domain ---


@pytest.mark.parametrize("method", ["GET", "HEAD"])
async def test_another_domain_of_the_store_leads_to_its_primary_one(visitor: Visitor, alias: str, method: str) -> None:
    response = await visitor.ask(method, "/products/1/a?x=1", host=alias)
    assert (response.status_code, response.headers["location"]) == (301, "https://shop.test/products/1/a?x=1")


async def test_a_host_in_another_case_leads_to_the_one_spelling(visitor: Visitor, site: Upstreams) -> None:
    response = await visitor.get("/", host="Shop.Test")
    assert (response.status_code, response.headers["location"]) == (301, "https://shop.test/")
    assert site.renders == []


async def test_a_port_is_no_part_of_the_domain(visitor: Visitor) -> None:
    assert (await visitor.get("/", host="shop.test:3000")).status_code == 200


@pytest.mark.parametrize(
    ("sent", "location"), [(ALIAS, "http://shop.test/a?x=1"), (f"{ALIAS}:3000", "http://shop.test:3000/a?x=1")]
)
async def test_on_a_developers_machine_it_stays_on_the_port(
    visitor: Visitor, alias: str, monkeypatch: pytest.MonkeyPatch, sent: str, location: str
) -> None:
    monkeypatch.setattr(get_settings(), "dev", True)
    response = await visitor.get("/a?x=1", host=sent)
    assert (response.status_code, response.headers["location"]) == (302, location)


async def test_the_redirect_reads_no_forwarded_host(visitor: Visitor, alias: str) -> None:
    aimed = await visitor.get("/", host=alias, headers={"x-forwarded-host": "evil.test"})
    assert aimed.headers["location"] == "https://shop.test/"
    assert (await visitor.get("/", headers={"x-forwarded-host": "evil.test"})).status_code == 200


async def test_no_store_is_sent_to_another(visitor: Visitor) -> None:
    assert (await visitor.get("/", host=OTHER_HOST)).status_code == 200


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE"])
async def test_a_request_with_a_body_is_not_redirected(visitor: Visitor, alias: str, method: str) -> None:
    assert (await visitor.ask(method, "/cart", host=alias)).status_code != 301


async def test_the_api_is_not_redirected(visitor: Visitor, alias: str) -> None:
    assert (await visitor.get("/api/_auth/session", host=alias)).status_code == 200


# --- moved addresses ---


@pytest.mark.parametrize(
    ("asked", "target"),
    [
        ("/sitemap_index.xml", "/sitemap.xml"),
        ("/__sitemap__/el-GR.xml", "/sitemap.xml"),
        ("/home", "/"),
        ("/en/home?x=1", "/en?x=1"),
    ],
)
async def test_an_address_that_moved(visitor: Visitor, asked: str, target: str) -> None:
    response = await visitor.get(asked)
    assert (response.status_code, response.headers["location"]) == (301, target)


async def test_an_encoded_address_of_a_private_preview_leads_to_the_plain_one(visitor: Visitor) -> None:
    plain = f"{BUILDER_PRIVATE_ROUTE}/cart"
    response = await visitor.get(f"/en{BUILDER_PRIVATE_ROUTE}/%63art?builder-canvas=1")
    assert (response.status_code, response.headers["location"]) == (302, f"/en{plain}?builder-canvas=1")
    assert (await visitor.get(f"/en{plain}")).status_code == 200


# --- the store's own files ---


async def test_the_indexnow_key_file_holds_the_key(visitor: Visitor, site: Upstreams) -> None:
    site.store(indexnowKey="abc123")
    response = await visitor.get("/abc123.txt")
    assert (response.text, response.headers["content-type"]) == ("abc123", "text/plain; charset=utf-8")
    site.render = lambda _: html(status=404)
    assert (await visitor.get("/other.txt")).status_code == 404


async def test_a_store_without_indexnow_serves_no_key(visitor: Visitor, site: Upstreams) -> None:
    site.store(indexnowKey="")
    await visitor.get("/.txt")
    assert len(site.renders) == 1


@pytest.mark.parametrize("path", ["/favicon.ico", "/favicon.png", "/logo.svg", "/favicon/apple-touch-icon.png"])
async def test_the_old_icon_paths_lead_to_the_stores_own_icon(visitor: Visitor, site: Upstreams, path: str) -> None:
    site.store(faviconUrl="https://assets.shop.test/icon.png")
    response = await visitor.get(path)
    assert (response.status_code, response.headers["location"]) == (302, "https://assets.shop.test/icon.png")
    assert response.headers["cache-control"] == "public, max-age=3600"


async def test_a_store_without_an_icon_has_none(visitor: Visitor, site: Upstreams) -> None:
    site.store(faviconUrl="")
    response = await visitor.get("/favicon.ico")
    assert response.status_code == 404
    assert "location" not in response.headers


@pytest.mark.parametrize("host", ["platform.test", "nobody.test"])
async def test_the_platform_and_an_unknown_host_get_the_platforms_icon(
    visitor: Visitor, site: Upstreams, host: str
) -> None:
    site.store("platform.test", isPlatformStorefront=True)
    icon = await visitor.get("/favicon/apple-touch-icon.png", host=host)
    assert (icon.status_code, icon.headers["location"]) == (302, "/platform-favicon/apple-touch-icon.png")


# --- the request's id ---


async def test_the_api_names_the_request_and_a_page_does_not(visitor: Visitor) -> None:
    assert (await visitor.get("/api/_auth/session", headers={"cf-ray": "ray-1"})).headers["x-request-id"] == "ray-1"
    failed = await visitor.get("/api/no-such-route")
    assert failed.status_code == 404
    assert failed.headers["x-request-id"]
    for page in ("/", "/apix", "/en/blog"):
        assert "x-request-id" not in (await visitor.get(page)).headers
