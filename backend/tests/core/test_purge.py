"""`POST /api/admin/cache/purge`: what Django's cache management removes, in which order, and what it never does."""

from collections.abc import Iterable
from typing import Any

import httpx
import pytest

from app.builder.document_purge import read_builder_epoch
from app.core.cache_key import vary_hash
from app.core.storage import CacheStorage, cache_storage
from app.core.tenant import get_tenant_config, tenant_config_epoch
from tests.commerce.samples import Json
from tests.core.site import HOST, OTHER_HOST, Upstreams, Visitor

RECORDS = ("Product", "Category", "BlogPost", "BlogCategory", "Promotion", "Slug")


def handler_key(name: str, host: str = HOST, rest: str = "el__list") -> str:
    """A cached route's entry (`tenant_cache_key`, as it is stored)."""
    return f"nitro:handlers:{name}:{host.replace('.', '')}__{rest}_hash.json"


def page_key(path: str, host: str = HOST) -> str:
    return f"nitro:routes:_:{path}.digest:host.{vary_hash(host)}:xdeviceclass.a:xtenantepoch.b.json"


def record_key(name: str, host: str = HOST) -> str:
    return f"nitro:functions:builderData{name}:{host}:el:1.json"


async def fill(*keys: str) -> None:
    for key in keys:
        await cache_storage().set_item(key, 1)


async def left(keys: Iterable[str]) -> list[str]:
    held = set(await cache_storage().get_keys())
    return [key for key in keys if key in held]


class Purger:
    """Django, asking for a purge."""

    def __init__(self, visitor: Visitor) -> None:
        self._visitor = visitor

    async def send(self, *, token: str = "shared-secret", **body: Any) -> httpx.Response:
        headers = {"x-cache-purge-token": token}
        return await self._visitor.post("/api/admin/cache/purge", body, host="storefront:3000", headers=headers)

    async def __call__(self, *patterns: str, **body: Any) -> Json:
        response = await self.send(patterns=list(patterns), **body)
        assert response.status_code == 200
        return response.json()


@pytest.fixture
def purge(visitor: Visitor) -> Purger:
    return Purger(visitor)


# --- who may ask, and for what ---


@pytest.mark.parametrize("token", ["", "wrong"])
async def test_nobody_without_the_secret_may_purge(purge: Purger, token: str) -> None:
    await fill(handler_key("ProductList"))
    assert (await purge.send(token=token, patterns=["nitro:*"], tenantConfig=True)).status_code == 401
    assert await left([handler_key("ProductList")])


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"patterns": []},
        {"patterns": [""]},
        {"patterns": ["a"] * 65},
        {"patterns": "nitro:*"},
        {"patterns": ["a"], "host": ""},
        {"patterns": ["a"], "host": None},
        {"builderDocuments": ["theme"]},
    ],
)
async def test_a_purge_that_names_nothing_is_refused(purge: Purger, body: Json) -> None:
    assert (await purge.send(**body)).status_code == 400


async def test_a_purge_looks_no_store_up(purge: Purger, site: Upstreams) -> None:
    await purge("nitro:*", host=HOST)
    assert site.lookups == []


# --- patterns ---


async def test_a_prefix_ends_where_a_segment_does(purge: Purger) -> None:
    keys = [handler_key("Product"), handler_key("ProductList")]
    await fill(*keys)
    assert await purge("cache:nitro:handlers:Product:*") == {
        "matched": 1,
        "deleted": 1,
        "blocked": 0,
        "dryRun": False,
    }
    assert await left(keys) == [handler_key("ProductList")]


async def test_a_star_in_the_middle_is_matched_against_the_whole_key(purge: Purger) -> None:
    keys = [handler_key("ProductList", rest="el__a"), handler_key("ProductList", rest="en__a")]
    await fill(*keys)
    await purge("nitro:handlers:*__en__*.json")
    assert await left(keys) == keys[:1]


async def test_a_key_two_patterns_claim_counts_once(purge: Purger) -> None:
    await fill(handler_key("ProductList"))
    assert (await purge("nitro:handlers:ProductList:*", "nitro:handlers:*"))["matched"] == 1


async def test_a_key_one_pattern_rejects_is_the_nexts_to_claim(purge: Purger) -> None:
    await fill(handler_key("ProductList"))
    answer = await purge("nitro:handlers:*nothing-has-this*", "nitro:handlers:*__el__*")
    assert answer["deleted"] == 1


async def test_what_is_no_cache_is_never_purged(purge: Purger) -> None:
    keys = ["session:1", "rate-limit:a:session:2", "throttle:3", "health:4"]
    await fill(*keys, handler_key("ProductList"))
    answer = await purge("*")
    assert (answer["deleted"], answer["blocked"]) == (1, 4)
    assert await left(keys) == keys


async def test_a_dry_run_counts_and_removes_nothing(purge: Purger, site: Upstreams) -> None:
    await get_tenant_config(HOST)
    epochs = tenant_config_epoch(HOST), await read_builder_epoch(HOST)
    keys = [handler_key("ProductList"), page_key("index"), record_key("Product")]
    await fill(*keys)
    answer = await purge(
        "nitro:handlers:*", builderDocuments=["template:home"], host=HOST, dryRun=True, tenantConfig=True
    )
    assert answer == {"matched": 3, "deleted": 0, "blocked": 0, "dryRun": True}
    assert await left(keys) == keys
    await get_tenant_config(HOST)
    assert (tenant_config_epoch(HOST), await read_builder_epoch(HOST)) == epochs
    assert len(site.lookups) == 1


# --- one store's purge ---


async def test_a_purge_of_one_store_reaches_no_other(purge: Purger) -> None:
    def entries(host: str) -> list[str]:
        return [handler_key("ProductList", host), page_key("products", host), f"nitro:functions:feed:{host}:el.json"]

    platform = "nitro:functions:catalogue:all.json"
    await fill(*entries(HOST), *entries(OTHER_HOST), *entries("myshop.test"), platform)
    assert (await purge("nitro:*", host="SHOP.test"))["deleted"] == 3
    everything = [*entries(HOST), *entries(OTHER_HOST), *entries("myshop.test"), platform]
    assert await left(everything) == everything[3:]
    # Without a store it is every store's.
    assert (await purge("nitro:*"))["deleted"] == 7


# --- the stores' settings ---


async def test_a_change_of_settings_makes_the_store_be_looked_up_again(purge: Purger, site: Upstreams) -> None:
    for host in (HOST, OTHER_HOST):
        await get_tenant_config(host)
    before = {host: tenant_config_epoch(host) for host in (HOST, OTHER_HOST)}
    await purge("nitro:handlers:*", host=HOST)
    assert {host: tenant_config_epoch(host) for host in before} == before

    await purge("nitro:handlers:*", host=HOST, tenantConfig=True)
    site.switch_off("blog")
    renewed = await get_tenant_config(HOST)
    assert renewed.config is not None
    assert renewed.config["features"]["blog"] is False
    assert tenant_config_epoch(HOST) != before[HOST]
    assert tenant_config_epoch(OTHER_HOST) == before[OTHER_HOST]


async def test_a_purge_shows_the_visitor_the_change(purge: Purger, visitor: Visitor, site: Upstreams) -> None:
    await visitor.get("/")
    site.store(name="Renamed")
    await purge("nitro:routes:*", host=HOST, tenantConfig=True)
    await visitor.get("/")
    assert [context["tenant"]["name"] for context in site.contexts] == [HOST, "Renamed"]


async def test_a_port_in_the_address_hides_no_page_from_the_purge(purge: Purger, visitor: Visitor) -> None:
    await visitor.get("/", host=f"{HOST}:3000")
    assert (await purge("nitro:routes:*", host=HOST))["deleted"] == 1


# --- the page builder's documents ---

PAGES = ("index", "en", "products", "products1a", "enproducts1a", "blog", "blogpost1a", "summersale", "ensummersale")


@pytest.mark.parametrize(
    ("documents", "gone"),
    [
        (["template:home"], {"index", "en"}),
        (["page:summer-sale"], {"summersale", "ensummersale"}),
        (["template:home", "page:summer-sale"], {"index", "en", "summersale", "ensummersale"}),
        (["template:blog"], {"blog"}),
        (["template:blog-post"], {"blogpost1a"}),
        (["group:header"], set(PAGES)),
        (["theme"], set(PAGES)),
        (["template:message"], set()),
        (["template:not-found"], set()),
    ],
)
async def test_a_document_purges_the_pages_that_draw_it(purge: Purger, documents: list[str], gone: set[str]) -> None:
    keys = {name: page_key(name) for name in PAGES}
    await fill(*keys.values(), page_key("index", OTHER_HOST))
    await purge(builderDocuments=documents, host=HOST)
    kept = await left(keys.values())
    assert {name for name, key in keys.items() if key not in kept} == gone
    assert await left([page_key("index", OTHER_HOST)])


async def test_the_menus_go_with_a_section_group_and_not_with_the_theme(purge: Purger) -> None:
    menus = handler_key("builderChrome")
    await fill(menus)
    await purge(builderDocuments=["theme"], host=HOST)
    assert await left([menus])
    await purge(builderDocuments=["group:header"], host=HOST)
    assert not await left([menus])


@pytest.mark.parametrize(
    ("document", "reads_records"), [("template:home", True), ("group:header", True), ("theme", False)]
)
async def test_the_records_a_page_shows_go_with_it(purge: Purger, document: str, reads_records: bool) -> None:
    records = [record_key(name) for name in RECORDS]
    others = [record_key("Media"), record_key("Targets"), record_key("Product", OTHER_HOST)]
    await fill(*records, *others)
    await purge(builderDocuments=[document], host=HOST)
    assert await left(records) == ([] if reads_records else records)
    assert await left(others) == others


async def test_the_records_go_first_then_the_epoch_moves_then_the_pages_go(
    purge: Purger, monkeypatch: pytest.MonkeyPatch
) -> None:
    """In any other order a render that runs meanwhile could store what the purge is about to remove."""
    steps: list[str] = []
    set_item, remove_items = CacheStorage.set_item, CacheStorage.remove_items

    async def told_set(self: CacheStorage, key: str, *args: Any) -> None:
        steps.append(key.partition(":")[0])
        await set_item(self, key, *args)

    async def told_remove(self: CacheStorage, keys: Iterable[str]) -> int:
        names = list(keys)
        steps.extend(sorted({":".join(name.split(":")[:2]) for name in names}))
        return await remove_items(self, names)

    await fill(record_key("Product"), page_key("index"))
    monkeypatch.setattr(CacheStorage, "set_item", told_set)
    monkeypatch.setattr(CacheStorage, "remove_items", told_remove)
    await purge(builderDocuments=["template:home"], host=HOST)
    assert steps == ["nitro:functions", "builder-epoch", "nitro:routes"]
    assert await read_builder_epoch(HOST)
    assert await read_builder_epoch(OTHER_HOST) == ""


# --- a storage that fails ---


async def test_a_purge_that_cannot_list_the_cache_failed(purge: Purger, monkeypatch: pytest.MonkeyPatch) -> None:
    async def fails(*_: object) -> list[str]:
        raise ConnectionError("no storage")

    monkeypatch.setattr(CacheStorage, "get_keys", fails)
    assert (await purge.send(patterns=["nitro:*"])).status_code == 503


async def test_a_key_that_could_not_be_removed_is_not_counted_as_removed(
    purge: Purger, monkeypatch: pytest.MonkeyPatch, lines: list[Json]
) -> None:
    async def fails(*_: object) -> int:
        raise ConnectionError("no storage")

    await fill(handler_key("ProductList"))
    monkeypatch.setattr(CacheStorage, "remove_items", fails)
    answer = await purge("nitro:*")
    assert (answer["matched"], answer["deleted"]) == (1, 0)
    assert "remove_items failed" in [line.get("message") for line in lines]


async def test_the_cache_is_listed_once_for_all_patterns(purge: Purger, monkeypatch: pytest.MonkeyPatch) -> None:
    get_keys = CacheStorage.get_keys
    listed: list[str] = []

    async def told(self: CacheStorage, prefix: str = "") -> list[str]:
        listed.append(prefix)
        return await get_keys(self, prefix)

    monkeypatch.setattr(CacheStorage, "get_keys", told)
    await purge("nitro:handlers:a:*", "nitro:handlers:b:*", "nitro:routes:*")
    assert len(listed) == 1
