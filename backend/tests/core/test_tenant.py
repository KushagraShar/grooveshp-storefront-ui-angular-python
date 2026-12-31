"""Which store a request is for, and how long this server believes what Django said of it."""

import asyncio
import time
from collections.abc import Callable

import httpx
import pytest

from app.core import tenant as tenant_module
from app.core.render_budget import render_budget
from app.core.storage import cache_storage
from app.core.tenant import (
    clear_tenant_cache,
    get_tenant_config,
    invalidate_tenant_configs,
    is_platform_tenant_config,
    tenant_config_epoch,
)
from tests.commerce.samples import Json
from tests.core.site import HOST, OTHER_HOST, SSR_SECRET, Upstreams, Visitor, html

type Advance = Callable[[float], None]


@pytest.fixture
def advance(monkeypatch: pytest.MonkeyPatch) -> Advance:
    """Moves the clock the copies are kept by."""
    passed = 0.0
    now = time.monotonic

    def move(seconds: float) -> None:
        nonlocal passed
        passed += seconds

    monkeypatch.setattr(tenant_module.time, "monotonic", lambda: now() + passed)
    return move


def _forget_the_copy_only(host: str = HOST) -> None:
    """Another process: it has a copy of its own and has not heard of a purge."""
    tenant_module._epochs[host] = (tenant_module._epochs[host][0], -1e9)


# --- a request ---


async def test_a_page_is_the_stores_its_host_names(visitor: Visitor, site: Upstreams, lines: list[Json]) -> None:
    await visitor.get("/", headers={"x-forwarded-host": OTHER_HOST, "x-tenant": OTHER_HOST})
    (context,) = site.contexts
    assert (context["tenant"]["schemaName"], context["tenantHost"]) == ("shop", HOST)
    assert (lines[-1]["tenantSchema"], lines[-1]["tenantName"]) == ("shop", HOST)


async def test_the_angular_servers_own_calls_name_the_store_they_are_for(visitor: Visitor) -> None:
    named = {"x-forwarded-host": OTHER_HOST, "x-ssr-secret": SSR_SECRET}
    context = (await visitor.get("/api/_context", host="127.0.0.1:3000", headers=named)).json()
    assert context["tenant"]["schemaName"] == "other"
    forged = await visitor.get("/api/_context", host="127.0.0.1:3000", headers={**named, "x-ssr-secret": "guess"})
    assert forged.status_code == 404


async def test_a_host_no_store_has_is_not_found(visitor: Visitor, site: Upstreams) -> None:
    response = await visitor.get("/api/_context", host="nobody.test")
    assert (response.status_code, response.json()["message"]) == (404, "Store not found")
    assert site.calls == []


@pytest.mark.parametrize("failure", [httpx.Response(500), httpx.Response(503), httpx.ConnectError("refused")])
async def test_a_store_django_cannot_look_up_is_unavailable_and_not_gone(
    visitor: Visitor, site: Upstreams, failure: httpx.Response | Exception
) -> None:
    site.lookup_failures[HOST] = failure
    assert (await visitor.get("/api/_context")).status_code == 503
    del site.lookup_failures[HOST]
    assert (await visitor.get("/api/_context")).status_code == 200


@pytest.mark.parametrize(
    "path", ["/api/_alive", "/api/_build", "/_health", "/api/texts/catalogue", "/api/builder/catalogue"]
)
async def test_what_needs_no_store_looks_none_up(visitor: Visitor, site: Upstreams, path: str) -> None:
    assert (await visitor.get(path, host="10.0.0.5:3000")).status_code == 200
    assert site.lookups == []


@pytest.mark.parametrize("path", ["/health", "/api/health", "/assets/main.css"])
async def test_what_nothing_serves_is_no_exception(visitor: Visitor, path: str) -> None:
    assert (await visitor.get(path, host="nobody.test")).json()["message"] == "Store not found"


async def test_a_pages_markdown_twin_is_the_platforms_alone(visitor: Visitor, site: Upstreams) -> None:
    site.store("platform.test", isPlatformStorefront=True)
    for path in ("/llms.txt", "/products/1/slug.md"):
        assert (await visitor.get(path)).status_code == 404
        assert (await visitor.get(path, headers={"x-forwarded-host": "platform.test"})).status_code == 404
    assert (await visitor.get("/llms.txt", host="platform.test")).status_code != 404


# --- the lookup ---


async def test_an_address_is_never_a_store(site: Upstreams) -> None:
    for host in ("10.0.0.5:3000", "[::1]:3000", ""):
        assert (await get_tenant_config(host)).type == "not_found"
    assert site.lookups == []
    site.store("1shop.test")
    assert (await get_tenant_config("1shop.test")).type == "ok"


async def test_a_store_is_asked_for_once_while_its_copy_is_fresh(site: Upstreams, advance: Advance) -> None:
    for host in (HOST, "SHOP.test", "shop.test:3000"):
        result = await get_tenant_config(host)
        assert result.config is not None
        assert result.config["schemaName"] == "shop"
    await get_tenant_config(OTHER_HOST)
    assert site.lookups == [HOST, OTHER_HOST]
    advance(5 * 60 + 1)
    await get_tenant_config(HOST)
    assert site.lookups == [HOST, OTHER_HOST, HOST]


async def test_a_host_that_is_no_store_is_not_remembered(site: Upstreams, lines: list[Json]) -> None:
    assert (await get_tenant_config("new.test")).type == "not_found"
    assert [line["domain"] for line in lines if line["level"] == "warn"] == ["new.test"]
    site.store("new.test")
    assert (await get_tenant_config("new.test")).type == "ok"


async def test_the_last_copy_stands_in_while_django_fails(site: Upstreams, advance: Advance) -> None:
    await get_tenant_config(HOST)
    advance(5 * 60 + 1)
    site.lookup_failures[HOST] = httpx.Response(503)
    assert (await get_tenant_config(HOST)).type == "ok"
    asked = len(site.lookups)
    assert [(await get_tenant_config(HOST)).type for _ in range(3)] == ["ok"] * 3
    # Django is asked again only once the copy has stood in for a while.
    assert len(site.lookups) == asked
    advance(31)
    site.lookup_failures[HOST] = httpx.Response(404)
    assert (await get_tenant_config(HOST)).type == "not_found"
    site.lookup_failures[HOST] = httpx.Response(503)
    assert (await get_tenant_config(HOST)).type == "error_5xx"


async def test_an_answer_that_is_no_store_is_a_failure(site: Upstreams, lines: list[Json]) -> None:
    site.store("bad.test", availableLocales="el")
    assert (await get_tenant_config("bad.test")).type == "error_5xx"
    assert any("validation" in line.get("message", "") for line in lines)


async def test_everyone_who_comes_meanwhile_waits_for_the_one_lookup(site: Upstreams) -> None:
    results = await asyncio.gather(*(get_tenant_config(HOST) for _ in range(20)))
    assert {result.type for result in results} == {"ok"}
    assert site.lookups == [HOST]


async def test_the_lookup_is_no_pages_whose_time_is_up(site: Upstreams) -> None:
    with render_budget(arrived_at=0):
        assert (await get_tenant_config(HOST)).type == "ok"


async def test_the_oldest_copy_goes_when_there_are_too_many(site: Upstreams, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(tenant_module, "_MAX_ENTRIES", 2)
    for host in ("a.test", "b.test", "c.test"):
        site.store(host)
        await get_tenant_config(host)
    await get_tenant_config("c.test")
    await get_tenant_config("a.test")
    assert site.lookups == ["a.test", "b.test", "c.test", "a.test"]


# --- a purge ---


async def test_a_purge_makes_every_process_ask_again(site: Upstreams, advance: Advance) -> None:
    await get_tenant_config(HOST)
    await get_tenant_config(OTHER_HOST)
    before = tenant_config_epoch(HOST), tenant_config_epoch(OTHER_HOST)
    site.store(name="Renamed")
    await cache_storage().set_item(f"tenant-config-epoch:{HOST}", "2")

    # Within the window this process has not heard of it.
    held = await get_tenant_config(HOST)
    assert held.config is not None
    assert held.config["name"] == HOST
    advance(6)
    renamed = await get_tenant_config(HOST)
    assert renamed.config is not None
    assert renamed.config["name"] == "Renamed"
    await get_tenant_config(OTHER_HOST)
    assert site.lookups == [HOST, OTHER_HOST, HOST]
    assert tenant_config_epoch(HOST) != before[0]
    assert tenant_config_epoch(OTHER_HOST) == before[1]


async def test_a_purge_of_the_platform_is_one_of_every_store(site: Upstreams) -> None:
    for host in (HOST, OTHER_HOST):
        await get_tenant_config(host)
    before = {host: tenant_config_epoch(host) for host in (HOST, OTHER_HOST)}
    await invalidate_tenant_configs()
    for host in (HOST, OTHER_HOST):
        await get_tenant_config(host)
        assert tenant_config_epoch(host) != before[host]
    assert len(site.lookups) == 4


async def test_an_answer_from_before_a_purge_is_not_kept(site: Upstreams, monkeypatch: pytest.MonkeyPatch) -> None:
    """The lookup is out when the purge comes: whoever waits gets its answer, the next visitor a new one."""
    answer = site._look_up

    def purged_meanwhile(domain: str) -> httpx.Response:
        clear_tenant_cache(domain)
        return answer(domain)

    with monkeypatch.context() as during_the_purge:
        during_the_purge.setattr(site, "_look_up", purged_meanwhile)
        assert (await get_tenant_config(HOST)).type == "ok"
    await get_tenant_config(HOST)
    assert site.lookups == [HOST, HOST]


async def test_the_shared_epoch_is_read_once_per_window(
    site: Upstreams, monkeypatch: pytest.MonkeyPatch, lines: list[Json]
) -> None:
    await get_tenant_config(HOST)
    read: list[str] = []
    storage = cache_storage()

    async def broken(key: str) -> None:
        read.append(key)
        raise ConnectionError("no storage")

    monkeypatch.setattr(storage, "get_item", broken)
    _forget_the_copy_only()
    lines.clear()
    for _ in range(5):
        assert (await get_tenant_config(HOST)).type == "ok"
    assert len(read) == 2
    assert [line["message"] for line in lines] == ["tenant epoch unreadable, keeping the cached configs"]


# --- the platform's own store ---


def test_the_platform_is_known_by_the_flag_of_its_row() -> None:
    assert is_platform_tenant_config({"primaryDomain": HOST, "isPlatformStorefront": True})
    assert not is_platform_tenant_config({"primaryDomain": HOST, "isPlatformStorefront": False})
    assert not is_platform_tenant_config({"primaryDomain": HOST})
    assert is_platform_tenant_config(None)
    assert is_platform_tenant_config({"primaryDomain": ""})


# --- the language and the device ---


@pytest.mark.parametrize(
    ("path", "locale"),
    [("/", "el"), ("/en/products/1/a", "en"), ("/en?locale=el", "en"), ("/english", "el"), ("/de/products", "el")],
)
async def test_a_page_is_in_the_language_of_its_address(
    visitor: Visitor, site: Upstreams, path: str, locale: str
) -> None:
    visitor.cookies["i18n_redirected"] = "de"
    await visitor.get(path, headers={"accept-language": "de", "x-language": "de"})
    assert site.contexts[0]["locale"] == locale


@pytest.mark.parametrize(("sent", "locale"), [("en", "en"), ("de", "el"), ("xx", "el"), (None, "el")])
async def test_the_api_is_told_the_language_of_the_page(visitor: Visitor, sent: str | None, locale: str) -> None:
    headers = {"x-language": sent} if sent else {}
    context = (await visitor.get("/api/_context?locale=en", headers={**headers, "accept-language": "en"})).json()
    assert context["locale"] == locale


async def test_a_language_the_store_does_not_serve_is_not_its(visitor: Visitor, site: Upstreams) -> None:
    site.store(availableLocales=["el"])
    await visitor.get("/en/products/1/a")
    assert site.contexts[0]["locale"] == "el"


async def test_the_device_class_is_read_off_the_user_agent_alone(visitor: Visitor, site: Upstreams) -> None:
    phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Mobile Safari/604"
    tablet = "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Safari/604"
    for user_agent in (phone, tablet, "", "Mozilla/5.0 (X11; Linux x86_64) Firefox/140"):
        await visitor.get("/cart", headers={"user-agent": user_agent, "x-device-class": "mobile"})
    assert [context["deviceClass"] for context in site.contexts] == ["mobile", "tablet", "desktop", "desktop"]


async def test_a_page_not_found_is_the_stores_own(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: html("nothing here", status=404)
    response = await visitor.get("/no/such/page")
    assert response.status_code == 404
    assert "nothing here" in response.text
