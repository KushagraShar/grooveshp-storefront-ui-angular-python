"""The editor's assistant: what goes to the agent gateway, and what of its answers the browser may read."""

from collections.abc import AsyncIterator, Iterator
from typing import Any

import httpx
import orjson
import pytest
import respx

from app.settings import get_settings
from app.shared.constants.builder_assistant import (
    BUILDER_ASSISTANT_BODY_MAX_BYTES,
    BUILDER_ASSISTANT_HISTORY_MAX,
    BUILDER_REFERENCE_BODY_BYTES,
    BUILDER_REFERENCE_HTML_BYTES,
    BUILDER_REFERENCE_IMAGE_BYTES,
    BUILDER_REFERENCE_MAX_IMAGES,
)
from tests.commerce.samples import Json
from tests.commerce.shop import Shop
from tests.content.conftest import STAFF_TOKEN

TURN = "/builder/assistant"
PLAN = "/builder/assistant/plan"

ASK: Json = {
    "documentKey": "template:home",
    "document": {
        "draft": {
            "sections": {"hero": {"type": "hero_banner@2", "settings": {"heading": "Γεια"}}},
            "order": ["hero"],
        },
        "i18n": {},
    },
    "nodeId": "hero",
    "mode": "change",
    "message": "Πιο σύντομο",
    "history": [],
    "locale": "el",
}
SECRET = "ΜΥΣΤΙΚΟ-ΣΧΕΔΙΟ"
DESIGN: Json = {
    "images": [{"mediaType": "image/png", "data": "iVBORw0KGgo="}],
    "html": f"<h1>{SECRET}</h1>",
    "textsAreMine": False,
}
PLAN_ASK: Json = {
    "documentKey": "page:about",
    "mode": "plan",
    "message": "Διάβασε το σχέδιο",
    "references": DESIGN,
    "locale": "el",
}
BODIES = {TURN: ASK, PLAN: PLAN_ASK}

STREAM = 'event: delta\ndata: {"text":"Γεια"}\n\nevent: done\ndata: {}\n\n'.encode()


class Pieces(httpx.AsyncByteStream):
    """An answer that comes in pieces, and is cut off where one of them is an error."""

    def __init__(self, *pieces: bytes | httpx.HTTPError) -> None:
        self._pieces = pieces
        self.is_closed = False

    async def __aiter__(self) -> AsyncIterator[bytes]:
        for piece in self._pieces:
            if isinstance(piece, httpx.HTTPError):
                raise piece
            yield piece

    async def aclose(self) -> None:
        self.is_closed = True


@pytest.fixture
def gateway(monkeypatch: pytest.MonkeyPatch, staff: Shop) -> Iterator[respx.Route]:
    monkeypatch.setattr(get_settings(), "agent_gateway_url", "http://gateway.test")
    with respx.mock(assert_all_called=False) as router:
        route = router.post(url__startswith="http://gateway.test")
        route.respond(200, headers={"content-type": "text/event-stream"}, content=STREAM)
        yield route


async def ask(staff: Shop, endpoint: str = TURN, body: Any = None, **options: Any) -> httpx.Response:
    return await staff.post(f"/api{endpoint}", BODIES[endpoint] if body is None else body, **options)


@pytest.mark.parametrize("endpoint", [TURN, PLAN])
async def test_asks_as_the_store_and_the_editor_and_streams_the_answer(
    staff: Shop, gateway: respx.Route, endpoint: str
) -> None:
    response = await ask(staff, endpoint)

    assert (response.status_code, response.content) == (200, STREAM)
    assert response.headers["content-type"] == "text/event-stream"
    assert response.headers["cache-control"] == "private, no-store, no-transform"
    sent = gateway.calls.last.request
    assert sent.url.path == endpoint
    # The Host the store is resolved from, never the gateway's own address.
    assert sent.headers["host"] == "shop.test"
    assert sent.headers["authorization"] == f"StaffBearer {STAFF_TOKEN}"
    assert orjson.loads(sent.content) == BODIES[endpoint]


async def test_hands_on_a_refusal_with_the_wait_it_asks_for(staff: Shop, gateway: respx.Route) -> None:
    used_up = {"error": "used up", "code": "budget_exhausted", "resetsAt": "2026-12-01T00:00:00+02:00"}
    gateway.respond(403, json=used_up)
    refused = await ask(staff)
    assert (refused.status_code, refused.json()) == (403, used_up)

    gateway.respond(429, json={"code": "rate_limited", "error": "slow down"}, headers={"retry-after": "30"})
    limited = await ask(staff)
    assert (limited.status_code, limited.headers["retry-after"]) == (429, "30")


async def test_reads_a_fault_only_as_the_gateway_documents_it(staff: Shop, gateway: respx.Route) -> None:
    documented = {"error": "try later", "code": "unavailable"}
    gateway.respond(503, json=documented)
    response = await ask(staff)
    assert (response.status_code, response.json()) == (503, documented)

    gateway.respond(503, json={"error": "redis at 10.0.0.4 refused", "code": "internal"})
    internal = await ask(staff)
    assert internal.status_code == 503
    assert "10.0.0.4" not in internal.text

    gateway.respond(500, text="panic: secret internals")
    panic = await ask(staff)
    assert panic.status_code == 500
    assert "secret internals" not in panic.text


async def test_a_fault_that_is_cut_off_or_endless_is_a_fault(staff: Shop, gateway: respx.Route) -> None:
    for pieces in (Pieces(b'{"error":"try', httpx.ReadError("cut")), Pieces(*[b"x" * 1024] * 5, b"never read")):
        gateway.respond(503, stream=pieces)
        response = await ask(staff)
        assert response.status_code == 503
        assert "try" not in response.text
        assert pieces.is_closed


async def test_answers_502_where_the_gateway_cannot_be_reached(staff: Shop, gateway: respx.Route) -> None:
    gateway.mock(side_effect=httpx.ConnectError("refused"))
    assert (await ask(staff)).status_code == 502


@pytest.mark.parametrize("endpoint", [TURN, PLAN])
async def test_calls_nobody_for_a_visitor(shop: Shop, endpoint: str) -> None:
    # Not the `gateway` fixture, which signs in: a call would leave the mock and fail the test.
    assert (await ask(shop, endpoint)).status_code == 401
    assert shop.django.requests == []


@pytest.mark.parametrize(
    "changes",
    [
        {"mode": "ideas", "nodeId": None},
        {"message": "   "},
        {"mode": "rewrite"},
        {"document": None},
        {"nodeId": "a b"},
        {"history": [{"role": "user", "text": "x"}] * (BUILDER_ASSISTANT_HISTORY_MAX + 1)},
    ],
)
async def test_refuses_a_turn_the_gateway_could_not_take(staff: Shop, gateway: respx.Route, changes: Json) -> None:
    assert (await ask(staff, TURN, {**ASK, **changes})).status_code == 400
    assert not gateway.called


@pytest.mark.parametrize(
    "changes",
    [
        {"mode": "change"},
        {"references": None},
        {"references": {"images": [], "html": "", "textsAreMine": False}},
        {"references": {**DESIGN, "images": [{"mediaType": "image/webp", "data": "AAAA"}]}},
        {"documentKey": "about"},
    ],
)
async def test_repeats_and_logs_nothing_of_a_design_it_refuses(
    staff: Shop, gateway: respx.Route, changes: Json
) -> None:
    response = await ask(staff, PLAN, {**PLAN_ASK, **changes})

    assert response.status_code == 400
    assert not gateway.called
    assert SECRET not in response.text
    assert SECRET not in str(staff.log)


async def in_chunks(content: bytes) -> AsyncIterator[bytes]:
    """A body sent without the length it has."""
    for start in range(0, len(content), 1 << 20):
        yield content[start : start + (1 << 20)]


@pytest.mark.parametrize(
    ("endpoint", "most"), [(TURN, BUILDER_ASSISTANT_BODY_MAX_BYTES), (PLAN, BUILDER_REFERENCE_BODY_BYTES)]
)
async def test_refuses_a_body_over_the_cap_whatever_length_it_declares(
    staff: Shop, gateway: respx.Route, endpoint: str, most: int
) -> None:
    large = orjson.dumps({**BODIES[endpoint], "filler": "y" * most})

    declared = await staff.post(f"/api{endpoint}", content=b"{}", headers={"content-length": str(most + 1)})
    chunked = await staff.post(f"/api{endpoint}", content=in_chunks(large))
    understated = await staff.post(f"/api{endpoint}", content=in_chunks(large), headers={"content-length": "120"})

    assert [response.status_code for response in (declared, chunked, understated)] == [413, 413, 413]
    assert not gateway.called


async def test_takes_a_design_at_every_cap_at_once(staff: Shop, gateway: respx.Route) -> None:
    image = {"mediaType": "image/png", "data": "A" * (BUILDER_REFERENCE_IMAGE_BYTES // 3 * 4)}
    largest = {
        **PLAN_ASK,
        "references": {
            "images": [image] * BUILDER_REFERENCE_MAX_IMAGES,
            "html": "x" * BUILDER_REFERENCE_HTML_BYTES,
            "textsAreMine": True,
        },
    }

    assert (await ask(staff, PLAN, largest)).status_code == 200
    assert orjson.loads(gateway.calls.last.request.content) == largest


async def test_refuses_a_body_that_is_not_json(staff: Shop, gateway: respx.Route) -> None:
    assert (await staff.post(f"/api{TURN}", content=b'{"documentKey":')).status_code == 400
    assert not gateway.called
