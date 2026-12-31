"""The Content-Security-Policy, and who may frame an answer."""

import re
from datetime import UTC, datetime, timedelta

import httpx
import pytest

from app.core.csp import generate_csp_nonce, stamp_csp_nonce
from app.core.sealed_cookie import seal
from app.schemas.django import StaffSessionResponse
from app.settings import get_settings
from app.shared.constants.builder_session import BUILDER_SESSION_COOKIE
from tests.commerce.samples import Json, sample
from tests.core.site import Upstreams, Visitor

CANVAS = "?builder-canvas=1"


def policy_of(response: httpx.Response) -> dict[str, list[str]]:
    """The policy's directives, each with its sources."""
    directives = [line.strip().split(" ") for line in response.headers["content-security-policy"].split(";")]
    return {name: sources for name, *sources in directives}


def framing_of(response: httpx.Response) -> tuple[list[str], str | None]:
    return policy_of(response)["frame-ancestors"], response.headers.get("x-frame-options")


def _staff_cookie(lives: timedelta) -> str:
    session = sample(StaffSessionResponse, token="staff-1", expiresAt=(datetime.now(UTC) + lives).isoformat())
    return seal(session, "builder-session")


@pytest.fixture
def staff(visitor: Visitor) -> Visitor:
    """A visitor who holds a live session of the page editor."""
    visitor.cookies[BUILDER_SESSION_COOKIE] = _staff_cookie(timedelta(hours=1))
    return visitor


# --- framing ---


@pytest.mark.parametrize("path", ["/", "/cart", "/en/products/1/a", f"/{CANVAS}"])
async def test_nobody_may_frame_a_page(visitor: Visitor, path: str) -> None:
    assert framing_of(await visitor.get(path)) == (["'none'"], "DENY")


async def test_the_store_may_frame_what_a_staff_member_previews(staff: Visitor) -> None:
    assert framing_of(await staff.get(f"/{CANVAS}")) == (["'self'"], "SAMEORIGIN")
    assert framing_of(await staff.get("/")) == (["'none'"], "DENY")


async def test_a_staff_session_that_is_over_frames_nothing(visitor: Visitor) -> None:
    visitor.cookies[BUILDER_SESSION_COOKIE] = _staff_cookie(timedelta(minutes=-1))
    assert framing_of(await visitor.get(f"/{CANVAS}")) == (["'none'"], "DENY")


@pytest.mark.parametrize("path", ["/_builder/preview/token-1", "/en/_builder/preview/token-1"])
async def test_any_https_site_may_frame_a_shared_preview(visitor: Visitor, path: str) -> None:
    assert framing_of(await visitor.get(path)) == (["https:"], None)


@pytest.mark.parametrize("path", ["/_builder/preview", "/_builder/previews/token-1", "/blog/_builder/preview/token-1"])
async def test_an_address_that_only_looks_like_one_is_none(visitor: Visitor, path: str) -> None:
    assert framing_of(await visitor.get(path)) == (["'none'"], "DENY")


async def test_json_may_not_be_framed_and_needs_no_policy(visitor: Visitor) -> None:
    response = await visitor.get("/api/_context")
    assert response.headers["x-frame-options"] == "DENY"
    assert "content-security-policy" not in response.headers


# --- the nonce ---


@pytest.mark.parametrize("path", ["/search", "/cart", "/account", "/blogging/2026", "/productsxyz/1"])
async def test_a_page_of_one_visitor_has_a_nonce_of_its_own(visitor: Visitor, site: Upstreams, path: str) -> None:
    one, other = await visitor.get(path), await visitor.get(path)
    nonces = [re.search(r"'nonce-([^']+)'", page.headers["content-security-policy"]) for page in (one, other)]
    assert nonces[0] is not None
    assert nonces[1] is not None
    assert nonces[0][1] != nonces[1][1]
    assert "'strict-dynamic'" in policy_of(one)["script-src"]
    assert f'<script nonce="{nonces[0][1]}">1</script>' in one.text
    assert site.contexts[0]["nonce"] == nonces[0][1]


@pytest.mark.parametrize("path", ["/", "/blog", "/blog/post/1/a", "/products/1/a", "/kelari", "/en/kelari", "/about"])
async def test_a_page_replayed_to_everyone_has_none(visitor: Visitor, path: str) -> None:
    response = await visitor.get(path)
    policy = response.headers["content-security-policy"]
    assert "nonce-" not in policy
    assert "strict-dynamic" not in policy
    assert "'unsafe-inline'" in policy_of(response)["script-src"]
    assert "<script>1</script>" in response.text


def test_a_nonce_is_sixteen_random_bytes() -> None:
    nonces = {generate_csp_nonce() for _ in range(50)}
    assert len(nonces) == 50
    assert all(re.fullmatch(r"[A-Za-z0-9+/]{22}==", nonce) for nonce in nonces)


@pytest.mark.parametrize(
    ("markup", "stamped"),
    [
        ('<script type="module" src="/a.js">', '<script nonce="n" type="module" src="/a.js">'),
        ("<script>1</script>", '<script nonce="n">1</script>'),
        ('<script nonce="mine">', '<script nonce="mine">'),
        ('<link rel="modulepreload" href="/a.js">', '<link nonce="n" rel="modulepreload" href="/a.js">'),
        ('<link href="/a.css" rel="stylesheet">', '<link href="/a.css" rel="stylesheet">'),
    ],
)
def test_the_nonce_goes_on_scripts_and_their_preloads(markup: str, stamped: str) -> None:
    assert stamp_csp_nonce(markup, "n") == stamped


# --- the sources ---


async def test_a_store_without_services_allows_none(visitor: Visitor) -> None:
    policy = (await visitor.get("/cart")).headers["content-security-policy"]
    for vendor in ("facebook", "tiktok", "openai", "clarity", "accounts.google.com"):
        assert vendor not in policy


@pytest.mark.parametrize(
    ("config", "origin", "directives"),
    [
        ({"metaPixelId": "1"}, "https://connect.facebook.net", {"script-src"}),
        ({"metaPixelId": "1"}, "https://www.facebook.com", {"img-src", "connect-src", "frame-src", "form-action"}),
        ({"tiktokPixelId": "1"}, "https://analytics.tiktok.com", {"script-src", "img-src", "connect-src"}),
        ({"openaiPixelId": "1"}, "https://bzrcdn.openai.com", {"script-src", "connect-src"}),
        ({"clarityProjectId": "1"}, "https://*.clarity.ms", {"script-src", "img-src", "connect-src"}),
    ],
)
async def test_a_service_is_allowed_by_the_stores_id_with_it(
    visitor: Visitor, site: Upstreams, config: Json, origin: str, directives: set[str]
) -> None:
    site.store(**config)
    policy = policy_of(await visitor.get("/cart"))
    assert {name for name, sources in policy.items() if origin in sources} == directives


async def test_the_stores_own_additions_take_no_other_scheme(visitor: Visitor, site: Upstreams) -> None:
    site.store(allowedCspSources=["https://widget.test", "wss://live.test", "data:", "http://plain.test", "*"])
    policy = policy_of(await visitor.get("/cart"))
    allowed = {name for name, sources in policy.items() if {"https://widget.test", "wss://live.test"} <= set(sources)}
    assert allowed == {"script-src", "img-src", "connect-src", "frame-src"}
    assert "http://plain.test" not in str(policy)
    assert "*" not in policy["connect-src"]
    assert "data:" not in policy["script-src"]


async def test_the_browser_may_reach_the_stores_api_host_and_no_other_stores(
    visitor: Visitor, site: Upstreams, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PUBLIC_DJANGO_HOST_NAME", "api.platform.test")
    get_settings.cache_clear()
    platform = policy_of(await visitor.get("/cart"))["connect-src"]
    assert {"https://api.platform.test", "wss://api.platform.test"} <= set(platform)
    site.stores["own.test"] = {**site.stores["shop.test"], "primaryDomain": "own.test", "apiDomain": "api.own.test"}
    own = policy_of(await visitor.get("/cart", host="own.test"))["connect-src"]
    assert {"https://api.own.test", "wss://api.own.test"} <= set(own)
    assert "api.platform.test" not in str(own)
    # What this server itself asks is nobody's to know.
    assert "backend.test" not in str(own + platform)


async def test_without_an_api_host_it_is_the_requests_own(visitor: Visitor) -> None:
    sources = policy_of(await visitor.get("/cart", headers={"x-forwarded-host": "evil.test"}))["connect-src"]
    assert "https://shop.test" in sources
    assert "evil.test" not in str(sources)


async def test_pictures_come_from_the_stores_and_the_platforms_hosts(
    visitor: Visitor, site: Upstreams, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PUBLIC_MEDIA_STREAM_ORIGIN", "https://assets.platform.test")
    monkeypatch.setenv("PUBLIC_STATIC_ORIGIN", "https://static.platform.test")
    monkeypatch.setenv("PUBLIC_MAPS_TILE_JSON_URL", "https://maps.platform.test/tiles.json")
    get_settings.cache_clear()
    site.store(assetsDomain="assets.shop.test", staticDomain="static.shop.test")
    policy = policy_of(await visitor.get("/cart"))
    hosts = {f"https://{kind}.{owner}.test" for kind in ("assets", "static") for owner in ("shop", "platform")}
    assert hosts <= set(policy["img-src"])
    assert hosts <= set(policy["connect-src"])
    assert "https://maps.platform.test" in policy["connect-src"]
    assert policy["worker-src"] == ["'self'"]


async def test_googles_sign_in_is_allowed_by_the_platforms_flag(
    visitor: Visitor, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PUBLIC_GOOGLE_GSI_ENABLE", "true")
    get_settings.cache_clear()
    policy = policy_of(await visitor.get("/cart"))
    assert "https://accounts.google.com/gsi/client" in policy["script-src"]
    assert "https://accounts.google.com/gsi/" in policy["frame-src"]
    assert "https://accounts.google.com/gsi/style" in policy["style-src"]
