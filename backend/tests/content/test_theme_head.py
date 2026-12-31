"""The look of a store in the head of its pages: its font faces, its `theme-color` and its stylesheet."""

import re

import httpx
import pytest

from app.builder.theme_head import theme_head_html
from app.core.context import RequestContext
from app.shared.theme.compile import theme_css
from app.shared.theme.constants import PLATFORM_THEME_COLOR
from app.shared.theme.defaults import theme_defaults_for
from app.shared.utils.degraded_render import is_degraded_render
from tests.commerce.samples import Json
from tests.commerce.shop import HOST, Shop
from tests.content.documents import release

VOLT = theme_defaults_for("volt")
# Its accent is the store's own, so a page drawn from the design's would fail.
PUBLISHED: Json = {
    **VOLT,
    "radius": "0.5rem",
    "colors": {**VOLT["colors"], "light": {**VOLT["colors"]["light"], "accent": "#123456"}},
}


def page(shop: Shop, address: str = "/", *, schema: str = "demo") -> RequestContext:
    """A page being rendered for the store, as the gateway asks for its head."""
    ctx = page_of_no_store(address)
    ctx.tenant = {**shop.django.store, "schemaName": schema}
    return ctx


def page_of_no_store(address: str = "/") -> RequestContext:
    path, _, query = address.partition("?")
    headers = [(b"host", HOST.encode())]
    scope = {"type": "http", "method": "GET", "path": path, "query_string": query.encode(), "headers": headers}
    return RequestContext({**scope, "scheme": "http", "client": ("10.1.2.3", 40000)}, no_body)


async def no_body() -> Json:
    return {"type": "http.request", "body": b"", "more_body": False}


def color_of(head: str) -> str:
    found = re.search(r'<meta name="theme-color" content="([^"]+)">', head)
    assert found is not None
    return found[1]


def stylesheet_of(head: str) -> str:
    found = re.search(r'<style id="tenant-theme"[^>]*>(.*)</style>$', head, re.DOTALL)
    assert found is not None
    return found[1]


def families_of(head: str) -> set[str]:
    return {name.strip("\"'") for name in re.findall(r"font-family:([^;}]+)", head.partition("</style>")[0])}


async def test_a_page_is_drawn_in_the_published_theme(shop: Shop) -> None:
    shop.django.reply(release(theme=PUBLISHED))

    head = await theme_head_html(page(shop))

    assert color_of(head) == "#123456"
    assert stylesheet_of(head) == theme_css(PUBLISHED, "volt")
    assert shop.django.paths == ["/builder/published"]


async def test_the_stylesheet_carries_the_pages_nonce(shop: Shop) -> None:
    shop.django.reply(release(theme=PUBLISHED))
    ctx = page(shop)
    ctx.state.csp_nonce = "abc123"
    assert '<style id="tenant-theme" nonce="abc123">' in await theme_head_html(ctx)


@pytest.mark.parametrize(("schema", "design", "accent"), [("demo", "volt", "#0038e8"), ("webside", None, "#003dff")])
async def test_a_store_without_a_theme_has_its_designs(
    shop: Shop, schema: str, design: str | None, accent: str
) -> None:
    shop.django.reply(release())
    ctx = page(shop, schema=schema)

    head = await theme_head_html(ctx)

    assert color_of(head) == accent
    assert stylesheet_of(head) == theme_css(theme_defaults_for(design), design)
    assert not is_degraded_render(ctx)


@pytest.mark.parametrize(
    "answer", [httpx.Response(502, json={"detail": "Bad gateway."}), release(theme={**PUBLISHED, "radius": "9rem"})]
)
async def test_a_theme_that_cannot_be_read_is_the_designs_and_kept_by_no_cache(shop: Shop, answer: object) -> None:
    shop.django.reply(answer)
    ctx = page(shop)

    head = await theme_head_html(ctx)

    assert stylesheet_of(head) == theme_css(VOLT, "volt")
    assert is_degraded_render(ctx)


async def test_the_page_editor_and_no_store_have_the_platforms_look(shop: Shop) -> None:
    platform = f'<meta name="theme-color" content="{PLATFORM_THEME_COLOR}">'
    for path in ("/_builder", "/en/_builder?ticket=x"):
        assert await theme_head_html(page(shop, path)) == platform
    assert await theme_head_html(page_of_no_store()) == platform
    assert shop.django.requests == []

    shop.django.reply(release(theme=PUBLISHED))
    assert color_of(await theme_head_html(page(shop, "/blog/_builder-tips"))) == "#123456"


async def test_a_page_carries_only_the_faces_its_theme_sets(shop: Shop) -> None:
    fonts = {"sans": "commissioner", "display": "vollkorn", "mono": "jetbrains-mono"}
    shop.django.reply(release(theme={**PUBLISHED, "fonts": fonts}))

    families = families_of(await theme_head_html(page(shop)))

    assert {"Commissioner", "Vollkorn", "JetBrains Mono"} <= families
    # Each with the metrics of its stand-in, so the text does not move when the font arrives.
    assert all(name.startswith(("Commissioner", "Vollkorn", "JetBrains Mono")) for name in families)


async def test_a_theme_of_system_fonts_loads_none(shop: Shop) -> None:
    fonts = {"sans": "system", "display": "system", "mono": "system-mono"}
    shop.django.reply(release(theme={**theme_defaults_for(None), "fonts": fonts}))
    assert "@font-face" not in await theme_head_html(page(shop, schema="webside"))


async def test_serves_the_files_its_faces_name(shop: Shop) -> None:
    shop.django.reply(release(theme=PUBLISHED))
    address = re.search(r"url\(([^)]+\.woff2)\)", await theme_head_html(page(shop)))
    assert address is not None

    font = await shop.get(address[1].strip("\"'"))

    assert (font.status_code, font.headers["content-type"]) == (200, "font/woff2")
    assert font.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert font.content.startswith(b"wOF2")
    for name in ("no-such-font.woff2", "fonts.json", "..%5Ctheme.json"):
        assert (await shop.get(f"/_fonts/{name}")).status_code == 404
