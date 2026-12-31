"""What every route of the editor has in common, and what each asks Django for the staff member."""

from dataclasses import dataclass, field
from typing import Any

import httpx
import pytest

from app.schemas import django as schemas
from tests.commerce.samples import Json, page_of, sample
from tests.commerce.shop import Shop
from tests.content.conftest import STAFF_TOKEN

DRAFT = {
    "draft": {"sections": {"hero": {"type": "hero_banner@1", "settings": {"heading": "Γεια"}}}, "order": ["hero"]},
    "i18n": {"en": {"hero": {"/heading": "Hello"}}},
}
REVIEWED = {"documents": ["template:home"], "note": "Νέο banner", "revisions": {"template:home": 5}}
GUIDE_TEXT = {"formOfAddress": "formal", "languages": {}}
IF_MATCH = {"if-match": "4"}


@dataclass(frozen=True)
class Call:
    """A request of the editor, what Django is asked for it and what Django answers."""

    method: str
    url: str
    asked: str
    answer: Any
    query: dict[str, str] = field(default_factory=dict)
    body: Any = None
    headers: dict[str, str] = field(default_factory=dict)
    status: int = 200

    @property
    def name(self) -> str:
        return f"{self.method} {self.url}"


DOCUMENT = sample(schemas.DocumentDetail, key="template:home", kind="template", **DRAFT)
GUIDE = sample(schemas.BrandGuide)
SCHEDULE = sample(schemas.Schedule)
ASSET = sample(schemas.Asset)
VERSION = sample(schemas.VersionList)

DOCUMENTS = "/builder/documents/template%3Ahome"
CALLS = [
    Call("GET", "/documents/template:home", DOCUMENTS, DOCUMENT),
    Call("DELETE", "/documents/page:about", "/builder/documents/page%3Aabout", None, headers=IF_MATCH, status=204),
    Call("PUT", "/documents/template:home/draft", f"{DOCUMENTS}/draft", DOCUMENT, body=DRAFT, headers=IF_MATCH),
    Call(
        *("POST", "/documents/template:home/checkpoint", f"{DOCUMENTS}/checkpoint", VERSION),
        body={"note": "Before the sale"},
        status=201,
    ),
    Call(
        *("GET", "/documents/template:home/versions?page=2", f"{DOCUMENTS}/versions", page_of()),
        query={"page": "2", "pageSize": "30"},
    ),
    Call("GET", "/documents/template:home/versions/3", f"{DOCUMENTS}/versions/3", sample(schemas.VersionDetail)),
    Call(
        *("POST", "/documents/template:home/versions/3/restore", f"{DOCUMENTS}/versions/3/restore", DOCUMENT),
        headers=IF_MATCH,
    ),
    Call("POST", "/publish", "/builder/publish", sample(schemas.Release), body=REVIEWED),
    Call(
        "POST",
        "/publish/check",
        "/builder/publish/check",
        sample(schemas.PublishCheck),
        body={"documents": ["template:home"]},
    ),
    Call("GET", "/schedules?status=pending", "/builder/schedules", page_of(), query={"status": "pending"}),
    Call(
        *("POST", "/schedules", "/builder/schedules", SCHEDULE),
        body={**REVIEWED, "scheduledFor": "2030-01-01T10:00:00+02:00"},
    ),
    Call("DELETE", "/schedules/9", "/builder/schedules/9", SCHEDULE),
    Call("POST", "/schedules/9/acknowledge", "/builder/schedules/9/acknowledge", SCHEDULE),
    Call("GET", "/preview-links", "/builder/preview-links", []),
    Call(
        *("POST", "/preview-links", "/builder/preview-links", sample(schemas.PreviewLinkCreated)),
        body=REVIEWED,
        status=201,
    ),
    Call("DELETE", "/preview-links/9", "/builder/preview-links/9", None, status=204),
    Call("GET", "/brand-guide", "/builder/brand-guide", GUIDE),
    Call("PUT", "/brand-guide", "/builder/brand-guide", GUIDE, body=GUIDE_TEXT, headers=IF_MATCH),
    Call(
        *("GET", "/brand-guide/history", "/builder/brand-guide/history", page_of()),
        query={"page": "1", "pageSize": "30"},
    ),
    Call(
        *("GET", "/brand-guide/history/3", "/builder/brand-guide/history/3"),
        sample(schemas.BrandGuide),
    ),
    Call(
        *("POST", "/brand-guide/history/3/restore", "/builder/brand-guide/history/3/restore", GUIDE), headers=IF_MATCH
    ),
    Call(
        *("GET", "/media?page=2&search=hero&ordering=-createdAt", "/builder/media", page_of()),
        query={"page": "2", "search": "hero", "ordering": "-createdAt"},
    ),
    Call("GET", "/media/4", "/builder/media/4", ASSET),
    Call("PATCH", "/media/4", "/builder/media/4", ASSET, body={"focalX": 0.25}),
    Call("DELETE", "/media/4", "/builder/media/4", None, status=204),
    Call("GET", "/features", "/builder/features", sample(schemas.BuilderFeatures)),
    Call(
        *("GET", "/link-labels?product=1,2", "/builder/link-labels", sample(schemas.LinkLabelsResponse)),
        query={"product": "1,2", "locale": "el"},
    ),
    Call(
        *("GET", "/link-search?q=cam", "/builder/link-search", sample(schemas.LinkSearchResponse)),
        query={"q": "cam", "locale": "el"},
    ),
    Call("GET", "/whats-new", "/whats-new/summary", sample(schemas.WhatsNewSummary)),
    Call("GET", "/assistant", "/builder/assistant", sample(schemas.AssistantState)),
    Call("POST", "/presence", "/builder/presence", {"documents": {}}, body={"documents": ["template:home"]}),
    Call("DELETE", "/presence", "/builder/presence", None, status=204),
]
every_call = pytest.mark.parametrize("call", CALLS, ids=[call.name for call in CALLS])


async def send(shop: Shop, call: Call) -> httpx.Response:
    return await shop.ask(call.method, f"/api/builder{call.url}", body=call.body, headers=call.headers)


@every_call
async def test_acts_for_the_staff_member(staff: Shop, call: Call) -> None:
    staff.django.reply(call.answer)

    response = await send(staff, call)

    assert response.status_code == call.status, response.text
    assert response.headers["cache-control"] == "private, no-store"
    if call.answer is not None:
        assert response.json() == call.answer
    sent = staff.django.last
    assert (sent.method, sent.path, sent.query) == (call.method, call.asked, call.query)
    assert sent.headers["authorization"] == f"StaffBearer {STAFF_TOKEN}"
    assert sent.headers.get("if-match") == call.headers.get("if-match")
    assert sent.body == call.body


@every_call
async def test_asks_nothing_for_whoever_is_not_staff(shop: Shop, call: Call) -> None:
    response = await send(shop, call)

    assert response.status_code == 401
    assert shop.django.requests == []


@every_call
async def test_hands_on_a_refusal_but_no_fault(staff: Shop, call: Call) -> None:
    refusal = {"detail": "Someone else changed this document.", "code": "revision_conflict", "currentRevision": 6}
    staff.django.reply(refusal, 409)
    refused = await send(staff, call)
    assert (refused.status_code, refused.json()) == (409, refusal)

    staff.django.reply({"detail": "Traceback (most recent call last)"}, 500)
    failed = await send(staff, call)
    assert failed.status_code >= 500
    assert "Traceback" not in failed.text


NO_ORDER = {"draft": {**DRAFT["draft"], "order": []}, "i18n": {}}


@pytest.mark.parametrize(
    ("method", "url", "body", "headers"),
    [
        *(("GET", f"/documents/{key}", None, {}) for key in ("home", "page:", "page:Home", "themes")),
        ("DELETE", "/documents/template:home", None, IF_MATCH),
        ("DELETE", "/documents/page:about", None, {}),
        ("PUT", "/documents/template:home/draft", DRAFT, {}),
        ("PUT", "/documents/template:home/draft", DRAFT, {"if-match": 'W/"4"'}),
        ("PUT", "/documents/home/draft", DRAFT, IF_MATCH),
        ("PUT", "/documents/template:home/draft", NO_ORDER, IF_MATCH),
        ("PUT", "/documents/template:home/draft", {"draft": DRAFT["draft"]}, IF_MATCH),
        ("GET", "/documents/template:home/versions?page=two", None, {}),
        ("POST", "/documents/template:home/versions/3/restore", None, {}),
        ("POST", "/documents/template:home/versions/x/restore", None, IF_MATCH),
        ("POST", "/publish", {"note": "x", "revisions": {"template:home": 5}}, {}),
        ("POST", "/publish", {"documents": ["template:home"]}, {}),
        ("GET", "/schedules?status=soon", None, {}),
        ("POST", "/schedules", REVIEWED, {}),
        ("DELETE", "/schedules/x", None, {}),
        ("POST", "/preview-links", {**REVIEWED, "documents": []}, {}),
        ("POST", "/preview-links", {**REVIEWED, "note": "x" * 256}, {}),
        ("DELETE", "/preview-links/x", None, {}),
        ("PUT", "/brand-guide", GUIDE_TEXT, {}),
        ("GET", "/brand-guide/history?page=x", None, {}),
        ("GET", "/brand-guide/history/x", None, {}),
        ("GET", "/media?ordering=colour", None, {}),
        ("GET", "/media/x", None, {}),
        ("PATCH", "/media/4", {"focalX": "left"}, {}),
        ("DELETE", "/media/x", None, {}),
        ("POST", "/presence", {"documents": "template:home"}, {}),
        ("POST", "/preview", {"documents": {}}, {}),
        ("POST", "/preview", {"documents": {"group:header": DRAFT}}, {}),
        ("POST", "/preview", {"documents": {"template:home": DRAFT, "page:about": DRAFT}}, {}),
    ],
)
async def test_refuses_what_django_would_not_take(
    staff: Shop, method: str, url: str, body: Any, headers: dict[str, str]
) -> None:
    response = await staff.ask(method, f"/api/builder{url}", body=body, headers=headers)

    assert response.status_code == 400, response.text
    assert staff.django.requests == []


async def test_lists_every_page_of_the_documents_as_one(staff: Shop) -> None:
    rows = [sample(schemas.DocumentList, key=f"page:{name}", kind="page") for name in ("about", "team", "vision")]
    pages = {"1": page_of(*rows[:2], total_pages=2), "2": page_of(rows[2], page=2, total_pages=2)}
    staff.django.reply(lambda sent: pages[sent.query["page"]])

    response = await staff.get("/api/builder/documents")

    assert [document["key"] for document in response.json()] == ["page:about", "page:team", "page:vision"]
    assert len(staff.django.requests) == 2


async def test_tells_the_editor_that_a_save_had_nothing_to_be_checked_against(staff: Shop) -> None:
    fault = {"detail": "The storefront could not be reached.", "code": "storefront_unavailable"}
    staff.django.reply(fault, 503)

    response = await staff.ask("PUT", "/api/builder/documents/template:home/draft", body=DRAFT, headers=IF_MATCH)

    assert (response.status_code, response.json()) == (503, fault)


async def test_names_the_language_of_the_editor(staff: Shop) -> None:
    staff.django.reply(sample(schemas.LinkSearchResponse))

    await staff.get("/api/builder/link-search?q=cam", headers={"x-language": "en"})

    assert staff.django.last.query["locale"] == "en"


async def test_refuses_an_answer_the_editor_could_not_read(staff: Shop) -> None:
    for url in ("/features", "/whats-new", "/assistant"):
        staff.django.reply({"unread": "many"})
        assert (await staff.get(f"/api/builder{url}")).status_code == 422


async def test_streams_an_upload_as_the_staff_member(staff: Shop) -> None:
    asset: Json = {"id": 4, "duplicate": True}
    staff.django.reply(asset, 201)

    response = await staff.ask(
        *("POST", "/api/builder/media"),
        content=b"--x--",
        headers={
            "content-type": "multipart/form-data; boundary=x",
            "authorization": "Bearer forged",
            "x-forwarded-host": "other.test",
        },
    )

    assert (response.status_code, response.json()) == (201, asset)
    assert response.headers["cache-control"] == "private, no-store"
    sent = staff.django.last
    assert sent.content == b"--x--"
    assert sent.headers["authorization"] == f"StaffBearer {STAFF_TOKEN}"
    assert sent.headers["x-forwarded-host"] == "shop.test"


async def test_opens_no_upload_for_whoever_is_not_staff(shop: Shop) -> None:
    response = await shop.ask("POST", "/api/builder/media", content=b"--x--")

    assert response.status_code == 401
    assert shop.django.requests == []
