"""A 401 for a token that is being replaced is no word on the shopper's sign-in: the answer is a 425.

Confirming a changed email address gives the shopper a new token, and Django takes the old one no more before it has
answered. A browser told "401" for the old token would end the sign-in that has just begun, so while it may still send
that token the answer says to ask again, and when (`Retry-After`).
"""

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

import httpx
import pytest

from tests.accounts.conftest import Browser, Clock, FakeDjango, refusal
from tests.accounts.fixtures import SESSION_GONE, make_bad_response, make_session_response, make_user_details

ANNA = {"user": {"id": 7}, "secure": {"sessionToken": "anna", "accessToken": "knox-old", "generation": "g-anna"}}
REFUSAL = {"detail": "Invalid token."}
VERIFY = "/api/_allauth/app/v1/auth/email/verify"
CALLS = [
    pytest.param(("GET", "/api/loyalty/summary"), id="a read"),
    pytest.param(("POST", "/api/loyalty/streak/read"), id="a change"),
]

type Call = tuple[str, str]
type Meanwhile = Callable[[], Awaitable[Any]]


class Shopper:
    """Anna, whose browser asks while she changes her address."""

    def __init__(self, django: FakeDjango, browser: Browser) -> None:
        self.django = django
        self.browser = browser

    async def is_refused(
        self, call: Call = ("GET", "/api/loyalty/summary"), meanwhile: Meanwhile | None = None
    ) -> httpx.Response:
        """A call sent now, whose token Django refuses once `meanwhile` has happened."""

        async def answer(_request: httpx.Request) -> httpx.Response:
            if meanwhile:
                await meanwhile()
            return refusal(401, REFUSAL)

        self.django.reply_once(answer)
        return await self.browser.ask(*call)

    async def confirms_her_address(self, at_django: Meanwhile | None = None) -> None:
        """She types the right code; `at_django` happens between Django's change and its answer."""
        confirmed = make_session_response({"id": 7})

        async def answer(_request: httpx.Request) -> Any:
            if at_django:
                await at_django()
            self.django.reply_once(make_user_details(7))
            return {**confirmed, "meta": {**confirmed["meta"], "access_token": "knox-new"}}

        self.django.reply_once(answer)
        response = await self.browser.post(VERIFY, {"key": "123456"})
        assert response.status_code == 200
        assert (await self.browser.session())["secure"]["accessToken"] == "knox-new"

    async def types_a_wrong_code(self, at_django: Meanwhile | None = None) -> None:
        async def answer(_request: httpx.Request) -> httpx.Response:
            if at_django:
                await at_django()
            return refusal(400, make_bad_response("incorrect_code", "key", "Incorrect code."))

        self.django.reply_once(answer)
        assert (await self.browser.post(VERIFY, {"key": "000000"})).status_code == 400

    async def never_got_the_answer(self) -> None:
        """Her browser goes on with the session it had."""
        await self.browser.hold(ANNA)


@pytest.fixture
async def anna(django: FakeDjango, browser: Browser, clock: Clock) -> Shopper:
    await browser.hold(ANNA)
    return Shopper(django, browser)


# --- a call whose token was replaced ---


@pytest.mark.parametrize("call", CALLS)
async def test_while_it_was_on_its_way_is_not_told_that_the_sign_in_has_ended(anna: Shopper, call: Call) -> None:
    response = await anna.is_refused(call, meanwhile=anna.confirms_her_address)

    assert response.status_code == 425


@pytest.mark.parametrize("call", CALLS)
async def test_is_not_told_so_before_django_has_answered_the_change(anna: Shopper, call: Call) -> None:
    answers: list[httpx.Response] = []

    async def ask() -> None:
        answers.append(await anna.is_refused(call))

    await anna.confirms_her_address(at_django=ask)

    assert [answer.status_code for answer in answers] == [425]


@pytest.mark.parametrize("began", ["later", "earlier"])
async def test_nor_when_another_change_has_ended_first(anna: Shopper, clock: Clock, began: str) -> None:
    """Two tabs change the session at once: the end of one leaves the note that the other needs."""
    asked, refused = asyncio.Event(), asyncio.Event()

    async def wait() -> None:
        asked.set()
        await refused.wait()

    earlier = asyncio.create_task(anna.types_a_wrong_code(wait)) if began == "earlier" else None
    if earlier:
        await asked.wait()
    answers: list[httpx.Response] = []

    async def ask() -> None:
        if earlier:
            refused.set()
            await earlier
        else:
            await anna.types_a_wrong_code()
        clock.advance(9_999)
        answers.append(await anna.is_refused())

    await anna.confirms_her_address(at_django=ask)

    assert [answer.status_code for answer in answers] == [425]


@pytest.mark.parametrize("call", CALLS)
async def test_is_told_once_the_new_session_had_the_time_to_come(anna: Shopper, clock: Clock, call: Call) -> None:
    await anna.confirms_her_address()
    await anna.never_got_the_answer()

    clock.advance(9_999)
    assert (await anna.is_refused(call)).status_code == 425

    clock.advance(1)
    assert (await anna.is_refused(call)).status_code == 401


@pytest.mark.parametrize("ending", ["moved", "expired"])
async def test_an_earlier_ending_hides_no_change_that_is_under_way(anna: Shopper, clock: Clock, ending: str) -> None:
    if ending == "moved":
        await anna.confirms_her_address()
    else:
        anna.django.reply_once(refusal(410, SESSION_GONE))
        await anna.browser.get("/api/_allauth/app/v1/auth/session")
    await anna.never_got_the_answer()
    clock.advance(11_000)
    answers: list[httpx.Response] = []

    async def ask() -> None:
        answers.append(await anna.is_refused())

    await anna.confirms_her_address(at_django=ask)

    assert [answer.status_code for answer in answers] == [425]


# --- when to ask again ---


async def test_says_to_ask_again_in_a_second_by_when_the_new_session_has_usually_come(anna: Shopper) -> None:
    response = await anna.is_refused(meanwhile=anna.confirms_her_address)

    assert response.headers["retry-after"] == "1"


async def test_says_a_second_for_as_long_as_the_change_is_under_way(anna: Shopper, clock: Clock) -> None:
    waits: list[str] = []

    async def ask() -> None:
        for milliseconds in (0, 1_500, 20_000):
            clock.advance(milliseconds)
            waits.append((await anna.is_refused()).headers["retry-after"])

    await anna.confirms_her_address(at_django=ask)

    assert waits == ["1", "1", "1"]


async def test_counts_its_time_from_the_end_of_the_change(anna: Shopper, clock: Clock) -> None:
    async def take_a_while() -> None:
        clock.advance(5_000)

    await anna.types_a_wrong_code(take_a_while)
    clock.advance(1_000)

    assert (await anna.is_refused()).headers["retry-after"] == "9"


@pytest.mark.parametrize("change", ["confirms_her_address", "types_a_wrong_code"])
async def test_after_that_says_when_it_can_judge(anna: Shopper, clock: Clock, change: str) -> None:
    await getattr(anna, change)()
    await anna.never_got_the_answer()
    assert (await anna.is_refused()).headers["retry-after"] == "1"

    clock.advance(1_200)
    assert (await anna.is_refused()).headers["retry-after"] == "9"

    clock.advance(9_000)
    response = await anna.is_refused()
    assert response.status_code == 401
    assert "retry-after" not in response.headers


async def test_a_sign_in_django_takes_no_more_is_said_to_have_ended_in_djangos_words(anna: Shopper) -> None:
    response = await anna.is_refused()

    assert response.status_code == 401
    assert response.json() == REFUSAL
