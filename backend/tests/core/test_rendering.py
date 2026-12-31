"""What this server and the Angular server tell each other, and what a visitor sees when either of them fails."""

import httpx
import pytest
from starlette.responses import Response

from app.core.context import RequestContext
from app.core.page_render import render_page
from app.gateway import ssr
from app.settings import Settings
from tests.commerce.samples import Json
from tests.core.site import HOST, SSR_SECRET, Upstreams, Visitor, context_of_page, html


def refuse(_: httpx.Request) -> httpx.Response:
    raise httpx.ConnectError("refused")


# --- a page ---


async def test_the_angular_server_is_told_where_the_page_is_and_for_whom(visitor: Visitor, site: Upstreams) -> None:
    await visitor.get("/en/search?q=%CE%B1&page=2", headers={"x-forwarded-proto": "https", "cf-ray": "ray-1"})
    (request,) = site.renders
    assert str(request.url) == "http://ssr.test/en/search?q=%CE%B1&page=2"
    assert request.headers["x-forwarded-host"] == HOST
    assert request.headers["x-ssr-secret"] == SSR_SECRET
    (context,) = site.contexts
    assert (context["origin"], context["locale"], context["requestId"]) == (f"https://{HOST}", "en", "ray-1")
    assert context["error"] is None
    assert context["arrivedAt"] > 0


async def test_the_page_has_the_stores_theme_in_its_head(visitor: Visitor) -> None:
    head = (await visitor.get("/")).text.partition("</head>")[0]
    assert '<meta name="theme-color"' in head
    assert '<style id="tenant-theme"' in head


async def test_what_the_angular_server_says_beside_the_page_stays_here(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: html(x_powered_by="Express", link="</a.md>; rel=alternate")
    response = await visitor.get("/cart")
    assert not {"x-powered-by", "link"} & set(response.headers)


async def test_only_a_page_of_the_visitors_own_brings_them_a_cookie(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: html(set_cookie="nuxt-auth-session=; Max-Age=0; Path=/; HttpOnly")
    response = await visitor.get("/cart")
    assert response.headers.get_list("set-cookie") == ["nuxt-auth-session=; Max-Age=0; Path=/; HttpOnly"]
    assert "set-cookie" not in (await visitor.get("/")).headers


async def test_the_platforms_pages_name_their_markdown_twins(visitor: Visitor, site: Upstreams) -> None:
    site.store("platform.test", isPlatformStorefront=True)
    link = (await visitor.get("/blog/?page=2", host="platform.test")).headers["link"]
    assert link == (
        '<https://platform.test/blog.md?page=2>; rel="alternate"; type="text/markdown", '
        '<https://platform.test/llms.txt>; rel="describedby"'
    )
    home = await visitor.get("/", host="platform.test")
    assert "<https://platform.test/index.md>" in home.headers["link"]
    assert '<link rel="alternate" type="text/markdown" href="/index.md">' in home.text
    assert "text/markdown" not in (await visitor.get("/")).text


async def test_the_browser_draws_the_page_while_the_angular_server_is_down(
    visitor: Visitor, site: Upstreams, settings: Settings
) -> None:
    settings.browser_dir.mkdir(parents=True)
    document = "<html><head></head><body>the app</body></html>"
    (settings.browser_dir / "index.csr.html").write_text(document, "utf-8")
    ssr._browser_document.cache_clear()
    site.render = refuse
    try:
        response = await visitor.load("/")
        assert (response.status_code, response.headers["cache-control"]) == (200, "private, no-store")
        assert "the app" in response.text
        assert 'id="tenant-theme"' in response.text
        site.render = lambda _: html("rendered")
        assert "rendered" in (await visitor.load("/")).text
    finally:
        ssr._browser_document.cache_clear()


# --- failures ---


async def test_a_person_sees_the_apps_error_page(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: html("the error page")
    response = await visitor.load("/products/1/a?x=1", host="nobody.test")
    assert response.status_code == 404
    assert "the error page" in response.text
    assert response.headers["cache-control"] == "private, no-store"
    (context,) = site.contexts
    assert (context["error"]["status"], context["error"]["statusMessage"]) == (404, "Store not found")
    assert "url" not in context["error"]


async def test_a_program_gets_json(visitor: Visitor, site: Upstreams) -> None:
    response = await visitor.get("/products/1/a", host="nobody.test")
    assert response.json() == {
        "url": "/products/1/a",
        "status": 404,
        "statusCode": 404,
        "statusText": "Store not found",
        "statusMessage": "Store not found",
        "message": "Store not found",
        "error": True,
    }
    assert site.renders == []


@pytest.mark.parametrize(
    ("headers", "is_page"),
    [
        ({"accept": "text/html,*/*"}, True),
        ({"sec-fetch-mode": "navigate", "accept": "*/*"}, True),
        ({"accept": "text/html", "x-requested-with": "XMLHttpRequest"}, False),
        ({"accept": "application/json"}, False),
        ({}, False),
    ],
)
async def test_who_is_a_person(visitor: Visitor, headers: dict[str, str], is_page: bool) -> None:
    response = await visitor.get("/cart", host="nobody.test", headers=headers)
    assert response.headers["content-type"].startswith("text/html" if is_page else "application/json")


async def test_the_api_always_answers_json(visitor: Visitor) -> None:
    for path in ("/api", "/api/no-such-route"):
        response = await visitor.load(path)
        assert (response.status_code, response.json()["message"]) == (404, f"Page not found: {path}")


async def test_a_method_a_route_does_not_take_is_refused_and_no_fault_of_ours(
    visitor: Visitor, lines: list[Json]
) -> None:
    response = await visitor.ask("PUT", "/api/_auth/session")
    assert (response.status_code, response.json()["message"]) == (405, "Method Not Allowed")
    assert response.headers["allow"]
    assert "error" not in {line["level"] for line in lines}


async def test_a_page_that_cannot_be_rendered_at_all_says_so_plainly(
    visitor: Visitor, site: Upstreams, lines: list[Json]
) -> None:
    site.render = refuse
    response = await visitor.load("/cart")
    assert (response.status_code, response.text) == (500, "500 Internal Server Error")
    assert "ConnectError" not in response.text
    assert lines[-1]["status"] == 500


async def test_a_render_that_broke_is_answered_with_the_error_page(visitor: Visitor, site: Upstreams) -> None:
    """The Angular server answers a crash with an empty text, which is nothing to show anybody."""
    crash = httpx.Response(500, headers={"content-type": "text/plain"})
    site.render = lambda request: html("the error page") if context_of_page(request)["error"] else crash
    for path in ("/cart", "/"):
        response = await visitor.load(path)
        assert (response.status_code, response.headers["x-robots-tag"]) == (500, "noindex, nofollow")
        assert "the error page" in response.text
    # Neither the crash nor its error page is kept for the next visitor.
    site.render = lambda _: html("rendered")
    assert "rendered" in (await visitor.load("/")).text


async def test_an_error_page_that_breaks_too_is_plain_text(visitor: Visitor, site: Upstreams) -> None:
    site.render = lambda _: httpx.Response(500, headers={"content-type": "text/plain"})
    response = await visitor.load("/cart")
    assert (response.status_code, response.text) == (500, "500 Internal Server Error")


async def test_a_fault_of_ours_is_logged_and_not_told(
    visitor: Visitor, monkeypatch: pytest.MonkeyPatch, lines: list[Json]
) -> None:
    from app.api import page_context

    async def fails(*_: object) -> None:
        raise ValueError("the secret detail")

    monkeypatch.setattr(page_context, "page_context", fails)
    response = await visitor.get("/api/_context")
    assert (response.status_code, response.json()["message"]) == (500, "Internal Server Error")
    assert "secret" not in response.text
    assert "unhandled" in [line.get("action") for line in lines]
    assert lines[-1]["error"] == {"name": "ValueError", "message": "the secret detail"}


# --- markdown ---


@pytest.fixture
def platform(site: Upstreams) -> str:
    """The one store that has markdown twins at their own addresses."""
    site.store("platform.test", isPlatformStorefront=True)
    return "platform.test"


async def test_a_page_in_the_making_is_no_loop_of_markdown(visitor: Visitor, site: Upstreams) -> None:
    """The twin of a page is made of the page's HTML: that request must be answered with HTML."""
    response = await visitor.get("/products", headers={"accept": "text/markdown", "x-md-negotiation-internal": "1"})
    assert response.headers["content-type"].startswith("text/html")
    assert len(site.renders) == 1


@pytest.mark.parametrize("path", ["/api/_context", "/_ipx/w_1/a.png", "/feed.xml", "/checkout/success"])
async def test_what_has_no_twin_is_asked_for_once(visitor: Visitor, monkeypatch: pytest.MonkeyPatch, path: str) -> None:
    from app.gateway import internal

    asked: list[str] = []

    async def internal_get(_: object, url: str, *__: object, **___: object) -> Response:
        asked.append(url)
        return Response(status_code=404)

    monkeypatch.setattr(internal, "internal_get", internal_get)
    await visitor.get(path, headers={"accept": "text/markdown"})
    assert asked == []


async def test_a_page_asked_for_as_markdown_is_its_twin(
    visitor: Visitor, site: Upstreams, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.gateway import internal

    asked: list[tuple[str, object]] = []

    async def internal_get(_: object, url: str, headers: object, **__: object) -> Response:
        asked.append((url, headers))
        return Response(status_code=404) if "missing" in url else Response("# Twin")

    monkeypatch.setattr(internal, "internal_get", internal_get)
    for path in ("/products/", "/"):
        response = await visitor.get(path, headers={"accept": "text/markdown"})
        assert (response.text, response.headers["vary"]) == ("# Twin", "Accept")
        assert response.headers["content-type"] == "text/markdown; charset=utf-8"
        assert response.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=3600"
    marker = {"x-md-negotiation-internal": "1"}
    assert asked == [("/products.md", marker), ("/index.md", marker)]
    # A page without a twin is the page.
    assert (await visitor.get("/missing", headers={"accept": "text/markdown"})).text.startswith("<html>")


async def test_the_servers_own_reader_gets_a_pages_redirect_and_nothing_of_the_visitor(
    visitor: Visitor, site: Upstreams, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.api import page_context

    async def reads_a_page(ctx: RequestContext, _: str) -> Json:
        answer = await render_page(ctx, "/account?tab=1")
        return {"status": answer.status_code, "location": answer.headers["location"]}

    monkeypatch.setattr(page_context, "page_context", reads_a_page)
    site.render = lambda _: httpx.Response(302, headers={"location": "/account/login?next=/account"})
    visitor.sign_in()
    answer = (await visitor.get("/api/_context")).json()
    assert (answer["status"], answer["location"]) == (302, "/account/login?next=/account")
    (request,) = site.renders
    assert request.url.raw_path == b"/account?tab=1"
    assert "cookie" not in request.headers
    assert site.contexts[0]["session"] == {}
