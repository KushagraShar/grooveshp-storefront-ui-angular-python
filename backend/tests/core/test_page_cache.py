"""Pages kept and replayed: under which key, for whom, until when, and what may be kept beyond this server."""

import asyncio
import time
from collections.abc import Callable
from typing import Any

import httpx
import pytest

from app.builder.document_purge import move_builder_epoch
from app.core import cached as cached_module
from app.core.cache_key import cache_key_belongs_to_host, vary_hash
from app.core.storage import CacheStorage, cache_storage
from app.core.tenant import invalidate_tenant_configs
from app.shared.constants.prerender import page_cache_ttl
from tests.commerce.samples import Json
from tests.commerce.shop import set_cookies
from tests.core.site import HOST, OTHER_HOST, Upstreams, Visitor, html

PRIVATE = ("private, no-store", None, None)
ON_THE_EDGE = ("no-cache", "max-age=60, stale-while-revalidate=86400", "storefront-html,storefront-html-shop")

type Advance = Callable[[float], None]


def caching_of(response: httpx.Response) -> tuple[str | None, str | None, str | None]:
    """What a browser, the edge and Django's purge are told of an answer."""
    headers = response.headers
    return headers.get("cache-control"), headers.get("cloudflare-cdn-cache-control"), headers.get("cache-tag")


async def settle() -> None:
    """Let what is made in the background be done."""
    while running := [task for task in cached_module._in_flight.values() if not task.done()]:
        await asyncio.gather(*running, return_exceptions=True)
    await asyncio.sleep(0)


async def page_keys() -> list[str]:
    return await cache_storage().get_keys("nitro:routes:_")


@pytest.fixture
def advance(monkeypatch: pytest.MonkeyPatch) -> Advance:
    """Moves the clock that says how old an entry is."""
    passed = 0.0
    now = time.time

    def move(seconds: float) -> None:
        nonlocal passed
        passed += seconds

    monkeypatch.setattr(cached_module.time, "time", lambda: now() + passed)
    return move


# --- the key ---


async def test_a_page_is_kept_under_the_name_django_purges(visitor: Visitor) -> None:
    await visitor.get("/en/products/1/red-shoes")
    (key,) = await page_keys()
    path, host, device, epoch = key.removesuffix(".json").split(":")[3:]
    assert path.startswith("enproducts1redsh.")
    assert host == f"host.{vary_hash(HOST)}"
    assert device == f"xdeviceclass.{vary_hash('desktop')}"
    assert epoch.startswith("xtenantepoch.")
    assert cache_key_belongs_to_host(key, HOST)
    assert not cache_key_belongs_to_host(key, OTHER_HOST)


async def test_the_home_page_has_a_name_too(visitor: Visitor) -> None:
    await visitor.get("/")
    assert (await page_keys())[0].startswith("nitro:routes:_:index.")


async def test_a_page_is_rendered_once_for_everyone_who_sees_the_same(visitor: Visitor, site: Upstreams) -> None:
    first, second = await visitor.get("/"), await visitor.get("/")
    assert first.text == second.text
    assert len(site.renders) == 1


async def test_visitors_who_come_at_once_wait_for_one_render(visitor: Visitor, site: Upstreams) -> None:
    pages = await asyncio.gather(*(visitor.get("/blog") for _ in range(10)))
    assert {page.status_code for page in pages} == {200}
    assert len(site.renders) == 1


async def test_the_store_the_device_and_the_query_have_pages_of_their_own(visitor: Visitor, site: Upstreams) -> None:
    await visitor.get("/products")
    await visitor.get("/products", host=OTHER_HOST)
    await visitor.get("/products", headers={"user-agent": "Mozilla/5.0 (iPhone) Mobile Safari/604"})
    await visitor.get("/products?page=2")
    assert [context["tenantHost"] for context in site.contexts] == [HOST, OTHER_HOST, HOST, HOST]


async def test_a_change_of_the_stores_settings_leaves_its_pages_behind(visitor: Visitor, site: Upstreams) -> None:
    for host in (HOST, OTHER_HOST):
        await visitor.get("/", host=host)
    await invalidate_tenant_configs(HOST)
    for host in (HOST, OTHER_HOST):
        await visitor.get("/", host=host)
    assert [context["tenantHost"] for context in site.contexts] == [HOST, OTHER_HOST, HOST]


async def test_an_ads_tag_makes_no_page_of_its_own(visitor: Visitor, site: Upstreams) -> None:
    await visitor.get("/products?page=2")
    await visitor.get("/products?utm_source=ad&page=2&gclid=click-1&fbclid=click-2")
    assert [render.url.raw_path for render in site.renders] == [b"/products?page=2"]
    # A page of one visitor's own is asked for as it came.
    await visitor.get("/cart?utm_source=ad")
    assert site.renders[-1].url.raw_path == b"/cart?utm_source=ad"


@pytest.mark.parametrize(
    ("path", "ttl"),
    [
        ("/", 300),
        ("/en", 300),
        ("/products/1/a", 300),
        ("/blog/post/1/a", 600),
        ("/info/returns", 600),
        ("/about", 3600),
        ("/kelari", 600),
        ("/cart", None),
        ("/account", None),
        ("/search", None),
        ("/a/b", None),
    ],
)
def test_which_pages_are_kept_and_for_how_long(path: str, ttl: int | None) -> None:
    assert page_cache_ttl(path) == ttl


# --- for whom ---


async def test_a_kept_page_is_rendered_for_nobody(visitor: Visitor, site: Upstreams) -> None:
    visitor.sign_in()
    visitor.cookies["nuxt-color-mode"] = "dark"
    headers = {"user-agent": "Mozilla/5.0 Firefox/140", "accept-language": "de", "referer": "https://from.test/"}
    response = await visitor.get("/", headers=headers)
    (context,) = site.contexts
    assert (context["anonymous"], context["session"], context["colorMode"]) == (True, {}, "system")
    assert context["nonce"] is None
    sent = site.renders[0].headers
    assert not {"cookie", "accept-language", "referer"} & set(sent)
    assert "Firefox" not in sent["user-agent"]
    assert set_cookies(response) == []


async def test_a_page_of_the_visitors_own_knows_them(visitor: Visitor, site: Upstreams) -> None:
    visitor.sign_in(user_id=7)
    visitor.cookies["nuxt-color-mode"] = "dark"
    await visitor.get("/cart")
    (context,) = site.contexts
    assert (context["anonymous"], context["session"]["user"], context["colorMode"]) == (False, {"id": 7}, "dark")
    assert "knox-1" not in str(context)
    assert "nuxt-auth-session=" in site.renders[0].headers["cookie"]
    assert await page_keys() == []


async def test_a_page_made_again_in_the_background_is_still_the_stores(
    visitor: Visitor, site: Upstreams, advance: Advance
) -> None:
    """A refresh runs after the answer it was started by: it must still be made for that request's store."""
    for host in (HOST, OTHER_HOST):
        await visitor.get("/", host=host)
    advance(301)
    await asyncio.gather(*(visitor.get("/", host=host) for host in (HOST, OTHER_HOST)))
    await settle()
    for request, context in zip(site.renders, site.contexts, strict=True):
        assert request.headers["x-forwarded-host"] == context["tenantHost"] == context["tenant"]["primaryDomain"]
    assert sorted(context["tenantHost"] for context in site.contexts) == sorted([HOST, OTHER_HOST] * 2)
    for host in (HOST, OTHER_HOST):
        assert (await visitor.get("/", host=host)).headers["cache-tag"].endswith(host.partition(".")[0])


# --- until when ---


async def test_an_old_page_is_served_once_more_while_it_is_made_again(
    visitor: Visitor, site: Upstreams, advance: Advance
) -> None:
    site.render = lambda _: html(f"render {len(site.renders)}")
    assert "render 1" in (await visitor.get("/")).text
    advance(301)
    assert "render 1" in (await visitor.get("/")).text
    await settle()
    assert "render 2" in (await visitor.get("/")).text
    assert len(site.renders) == 2


async def test_an_old_page_outlives_an_angular_server_that_fails(
    visitor: Visitor, site: Upstreams, advance: Advance
) -> None:
    await visitor.get("/")
    advance(301)
    site.render = lambda _: html("broken", status=500)
    for _ in range(2):
        assert "page /" in (await visitor.get("/")).text
        await settle()


@pytest.mark.parametrize("status", [404, 410, 500])
async def test_a_failed_page_is_not_kept(visitor: Visitor, site: Upstreams, status: int) -> None:
    site.render = lambda _: html(status=status)
    for _ in range(2):
        response = await visitor.get("/products/1/gone")
        assert (response.status_code, caching_of(response)) == (status, PRIVATE)
    assert len(site.renders) == 2
    assert await page_keys() == []


async def test_a_page_with_a_part_missing_is_kept_by_nobody(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: html(x_degraded_render="1")
    for _ in range(2):
        response = await visitor.get("/")
        assert (response.status_code, caching_of(response)) == (200, PRIVATE)
        assert "x-degraded-render" not in response.headers
    assert len(site.renders) == 2


async def test_a_page_without_the_stores_theme_is_kept_by_nobody(visitor: Visitor, site: Upstreams) -> None:
    theme = site.answers["/builder/published"]
    site.answers["/builder/published"] = httpx.Response(500)
    response = await visitor.get("/")
    assert (response.status_code, caching_of(response)) == (200, PRIVATE)
    site.answers["/builder/published"] = theme
    assert caching_of(await visitor.get("/")) == ON_THE_EDGE


# --- a purge while the page is made ---


@pytest.mark.parametrize(("purged", "kept"), [(HOST, 0), (OTHER_HOST, 1)])
async def test_a_page_made_of_what_a_purge_dropped_is_not_kept(
    visitor: Visitor, site: Upstreams, monkeypatch: pytest.MonkeyPatch, purged: str, kept: int
) -> None:
    from app.gateway import pages

    render_page = pages.render_page

    async def rendered_during_a_purge(*args: Any, **kwargs: Any) -> Any:
        page = await render_page(*args, **kwargs)
        await move_builder_epoch(purged)
        return page

    monkeypatch.setattr(pages, "render_page", rendered_during_a_purge)
    response = await visitor.get("/")
    assert response.status_code == 200
    assert len(await page_keys()) == kept
    assert caching_of(response) == (ON_THE_EDGE if kept else PRIVATE)


@pytest.mark.parametrize(("unread", "kept"), [(1, 1), (2, 0)])
async def test_a_page_goes_on_when_the_epoch_cannot_be_read(
    visitor: Visitor, monkeypatch: pytest.MonkeyPatch, unread: int, kept: int
) -> None:
    """Not known as the render starts: it is not tracked. Not known as it ends: a purge may have landed unseen."""
    get_item = CacheStorage.get_item
    reads = 0

    async def fails_once(self: CacheStorage, key: str) -> Any:
        nonlocal reads
        if key.startswith("builder-epoch"):
            reads += 1
            if reads == unread:
                raise ConnectionError("no storage")
        return await get_item(self, key)

    monkeypatch.setattr(CacheStorage, "get_item", fails_once)
    assert (await visitor.get("/")).status_code == 200
    assert len(await page_keys()) == kept


# --- beyond this server ---


async def test_the_edge_may_keep_a_kept_page_and_the_browser_asks_again(visitor: Visitor) -> None:
    for _ in range(2):
        assert caching_of(await visitor.get("/")) == ON_THE_EDGE


async def test_a_browser_that_has_the_page_is_told_so(visitor: Visitor) -> None:
    page = await visitor.get("/")
    again = await visitor.get("/", headers={"if-none-match": page.headers["etag"]})
    assert (again.status_code, again.content, caching_of(again)) == (304, b"", ON_THE_EDGE)


async def test_a_head_has_the_headers_and_no_body(visitor: Visitor) -> None:
    response = await visitor.ask("HEAD", "/")
    assert (response.status_code, response.content, caching_of(response)) == (200, b"", ON_THE_EDGE)


@pytest.mark.parametrize("path", ["/cart", "/?builder-canvas=1", "/api/_context", "/api/no-such-route"])
async def test_what_is_one_visitors_is_kept_nowhere(visitor: Visitor, path: str) -> None:
    for _ in range(2):
        assert caching_of(await visitor.get(path)) == PRIVATE


async def test_a_page_that_sets_a_cookie_is_the_visitors(visitor: Visitor, site: Upstreams) -> None:
    # A signed-in shopper of a store whose accounts are off loses the session with the page they load.
    site.switch_off("customerAccounts")
    visitor.sign_in()
    response = await visitor.load("/")
    assert set_cookies(response)
    assert caching_of(response) == PRIVATE


async def test_the_api_keeps_the_policy_it_states(visitor: Visitor) -> None:
    kept = await visitor.get("/api/icons/lucide.json?icons=house")
    assert kept.headers["cache-control"].startswith("s-maxage=604800")
    assert "cache-tag" not in kept.headers


async def test_a_redirect_of_the_app_goes_out_as_it_is(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: httpx.Response(302, headers={"location": "/account/login?next=%2Faccount"})
    response = await visitor.get("/account")
    assert (response.status_code, response.headers["location"]) == (302, "/account/login?next=%2Faccount")


async def test_a_storage_that_fails_costs_the_cache_and_not_the_page(
    visitor: Visitor, monkeypatch: pytest.MonkeyPatch, lines: list[Json]
) -> None:
    async def fails(*_: Any, **__: Any) -> None:
        raise ConnectionError("no storage")

    monkeypatch.setattr(CacheStorage, "get_item", fails)
    monkeypatch.setattr(CacheStorage, "set_item", fails)
    assert (await visitor.get("/")).status_code == 200
    assert "Cache read error" in [line.get("message") for line in lines]
