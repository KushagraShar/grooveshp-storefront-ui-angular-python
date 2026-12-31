"""A store's own redirects: where an old address leads (Django's rules, by its own cases), and when they are asked."""

from pathlib import Path
from typing import Any

import httpx
import orjson
import pytest

from app.core.redirects import find_redirect, is_store_path, normalise_redirect_path, read_redirect_epoch
from tests.core.site import HOST, OTHER_HOST, Upstreams, Visitor, html

CASES: dict[str, Any] = orjson.loads((Path(__file__).parent / "fixtures" / "redirect-cases.json").read_bytes())


@pytest.mark.parametrize(("raw", "path"), [(case["raw"], case["path"]) for case in CASES["normalise"]])
def test_reads_an_address_as_django_does(raw: str, path: str | None) -> None:
    assert normalise_redirect_path(raw) == path


@pytest.mark.parametrize(
    ("group", "case"), [(group, case) for group in CASES["lookup"] for case in group["cases"]], ids=str
)
def test_finds_what_django_finds(group: dict[str, Any], case: dict[str, Any]) -> None:
    redirects = {path: {"to": target, "permanent": True} for path, target in group["redirects"].items()}
    found = find_redirect(redirects, case["request"], group["locales"])
    assert (found.location if found else None) == case["location"]


@pytest.mark.parametrize(("permanent", "status"), [(True, 301), (False, 302)])
def test_a_redirect_is_for_good_or_for_now(permanent: bool, status: int) -> None:
    found = find_redirect({"/a": {"to": "/b", "permanent": permanent}}, "/a", ["el"])
    assert found is not None
    assert found.status == status


@pytest.mark.parametrize("location", ["/", "/a?next=//elsewhere.test", "/%2F%2Felsewhere.test"])
def test_stays_on_the_store(location: str) -> None:
    assert is_store_path(location)


@pytest.mark.parametrize("location", ["//elsewhere.test", "/\\elsewhere.test", "https://elsewhere.test/a", "a", ""])
def test_leaves_the_store(location: str) -> None:
    assert not is_store_path(location)


# --- a request ---


@pytest.fixture
def missing(site: Upstreams) -> Upstreams:
    """A store whose every page is missing, and which knows where some of them went."""
    site.render = lambda _: html("not found", status=404)
    site.answers["/redirects"] = {
        "/old": {"to": "/new", "permanent": True},
        "/sale.pdf": {"to": "/offers", "permanent": False},
        "/a?b": {"to": "/read-as-sent", "permanent": True},
        "/evil": {"to": "//elsewhere.test", "permanent": True},
    }
    return site


@pytest.mark.parametrize("method", ["GET", "HEAD"])
async def test_a_missing_page_leads_to_where_it_went(visitor: Visitor, missing: Upstreams, method: str) -> None:
    response = await visitor.ask(method, "/old?utm=1", headers={"accept": "text/html"})
    assert (response.status_code, response.headers["location"]) == (301, "/new?utm=1")
    assert response.headers["cache-control"] == "private, max-age=3600"
    assert response.content == b""
    assert not {"etag", "last-modified", "content-type"} & set(response.headers)


@pytest.mark.parametrize(("asked", "location"), [("/sale.pdf", "/offers"), ("/en/old", "/en/new")])
async def test_whatever_the_address_names(visitor: Visitor, missing: Upstreams, asked: str, location: str) -> None:
    assert (await visitor.get(asked)).headers["location"] == location


async def test_an_encoded_question_mark_is_part_of_the_path(visitor: Visitor, missing: Upstreams) -> None:
    assert (await visitor.get("/a%3Fb")).headers["location"] == "/read-as-sent"


@pytest.mark.parametrize("path", ["/unknown", "/evil"])
async def test_an_address_that_leads_nowhere_stays_missing(visitor: Visitor, missing: Upstreams, path: str) -> None:
    response = await visitor.get(path)
    assert (response.status_code, "not found" in response.text) == (404, True)


async def test_a_page_that_exists_is_never_hidden(visitor: Visitor, missing: Upstreams) -> None:
    missing.render = lambda _: html("still here")
    assert "still here" in (await visitor.get("/old")).text
    assert missing.calls_to("/redirects") == []


@pytest.mark.parametrize(
    ("method", "path", "host"),
    [("POST", "/old", HOST), ("GET", "/api/old", HOST), ("GET", "/old", "nobody.test"), ("GET", "/_ipx/_/old", HOST)],
)
async def test_nobody_asks_for_them_elsewhere(
    visitor: Visitor, missing: Upstreams, method: str, path: str, host: str
) -> None:
    response = await visitor.ask(method, path, host=host)
    assert "location" not in response.headers
    assert missing.calls_to("/redirects") == []


async def test_a_page_that_failed_asks_nothing(visitor: Visitor, missing: Upstreams) -> None:
    missing.render = lambda _: html(status=500)
    assert (await visitor.get("/old")).status_code == 500
    assert missing.calls_to("/redirects") == []


async def test_redirects_that_cannot_be_read_leave_the_page_missing(visitor: Visitor, missing: Upstreams) -> None:
    missing.answers["/redirects"] = httpx.Response(500)
    assert (await visitor.get("/old")).status_code == 404


async def test_they_are_read_once_for_each_store(visitor: Visitor, missing: Upstreams) -> None:
    for host in (HOST, HOST, OTHER_HOST):
        await visitor.get("/old", host=host)
    assert [call.headers["x-forwarded-host"] for call in missing.calls_to("/redirects")] == [HOST, OTHER_HOST]


async def test_an_edit_is_seen_at_once(visitor: Visitor, missing: Upstreams) -> None:
    await visitor.get("/old")
    missing.answers["/redirects"] = {"/old": {"to": "/newer", "permanent": True}}
    purge = {"patterns": ["nitro:functions:redirectMap:*"], "host": HOST}
    headers = {"x-cache-purge-token": "shared-secret"}
    assert (await visitor.post("/api/admin/cache/purge", purge, headers=headers)).status_code == 200
    assert (await visitor.get("/old")).headers["location"] == "/newer"
    # A purge of anything else moves nothing.
    epoch = await read_redirect_epoch(HOST)
    purge["patterns"] = ["nitro:handlers:ProductList:*"]
    await visitor.post("/api/admin/cache/purge", purge, headers=headers)
    assert await read_redirect_epoch(HOST) == epoch != ""
