"""Keys of what is cached: apart for every store and language, and named so that Django's purge finds them."""

import pytest

from app.core import tenant as tenant_module
from app.core.cache_key import cache_key_belongs_to_host, escape_key, tenant_cache_key, vary_hash
from app.core.locale import page_locale, request_locale
from app.core.tenant import invalidate_tenant_configs
from tests.core.test_django_calls import request


def key_of(host: str = "shop.test", key: str = "products", locale: str = "el") -> str:
    ctx = request(host=host, x_forwarded_host="evil.test")
    ctx.locale = locale
    return tenant_cache_key(ctx, key)


def test_a_key_names_the_store_then_the_language_then_the_rest() -> None:
    assert key_of().startswith("shop.test__el__products__e0.0_")
    assert key_of() == key_of("SHOP.test:3000")
    assert key_of() != key_of(locale="en")


@pytest.mark.parametrize(
    ("one", "other"),
    [
        (key_of("my-store.gr"), key_of("mystore.gr")),
        (key_of(key="ordering=-price"), key_of(key="ordering=price")),
        (key_of(key="a=1&b=2"), key_of(key="a=1b=2")),
        (key_of("a.test"), key_of("b.test")),
    ],
)
def test_keys_that_differ_in_a_sign_stay_apart_as_they_are_stored(one: str, other: str) -> None:
    assert escape_key(one) != escape_key(other)


async def test_a_change_of_the_stores_settings_moves_its_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    before, others = key_of(), key_of("other.test")
    await invalidate_tenant_configs("shop.test")
    monkeypatch.setitem(tenant_module._epochs, "shop.test", ("0.1767225600000", 0.0))
    assert key_of() != before
    assert key_of("other.test") == others


@pytest.mark.parametrize(
    ("host", "token"),
    [
        # As the Nuxt storefront's server stores them, and as Django purges by them: another recipe purges nothing.
        ("webside.gr", "L7PoZKHFRT"),
        ("demo.grooveshop.space", "uGk9nD1HSf"),
        ("fyteia.grooveshop.space", "QKVOqD0FHL"),
    ],
)
def test_a_stores_pages_carry_the_token_django_knows(host: str, token: str) -> None:
    assert vary_hash(host) == token


@pytest.mark.parametrize(
    ("key", "owned"),
    [
        ("nitro:handlers:ProductList:shoptest__el__products_x.json", True),
        ("nitro:handlers:ProductList:shoptestgr__el__products_x.json", False),
        ("nitro:handlers:icon:lucide_abc.json", False),
        (f"nitro:routes:_:index.a:host.{vary_hash('shop.test')}:xdeviceclass.b.json", True),
        (f"nitro:routes:_:index.a:host.{vary_hash('other.test')}:xdeviceclass.b.json", False),
        ("nitro:functions:feed:shop.test:el.json", True),
        ("nitro:functions:feed:shop.test.json", True),
        ("nitro:functions:feed:my-shop.test:el.json", False),
        ("nitro:functions:catalogue:all.json", False),
        ("rate:evlog-ingest:shop.test:1.1.1.1", False),
        ("tenant-config-epoch:shop.test", False),
    ],
)
def test_knows_whose_an_entry_is(key: str, owned: bool) -> None:
    assert cache_key_belongs_to_host(key, "shop.test") is owned


@pytest.mark.parametrize(
    ("path", "stated", "locale"),
    [("/en/cart", None, "en"), ("/cart", "en", "el"), ("/api/cart", "en", "en"), ("/api/cart", None, "el")],
)
def test_the_language_is_the_pages(path: str, stated: str | None, locale: str) -> None:
    assert page_locale(path, stated, {"availableLocales": ["el", "en"], "defaultLocale": "el"}) == locale


def test_a_request_no_step_has_read_is_in_the_default_language() -> None:
    assert request_locale(request("/_ipx/_/a.png")) == "el"
