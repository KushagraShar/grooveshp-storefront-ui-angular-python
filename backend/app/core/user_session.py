"""The shopper's session: one sealed cookie, and every write of it.

A write sends the whole cookie back as the request read it when it began, and the browser keeps the write whose answer
comes last. So the answer to a request that began before a sign-in, a sign-out or a change of account would put the
shopper of before back in, or the one of now out.

Hence generations. A session belongs to one, `secure.generation`, or its own id until its first sign-in. Whatever
changes who is signed in, or the tokens they go by, ends the generation and starts another; that it ended is noted
where every process sees it, before the answer leaves. An answer about a generation that has ended writes nothing.

The browser may never get the answer that ended it (the connection dropped, the page was loaded again). It then still
brings the ended session, so what a shopper does next goes through at once: only a request that began before the end
loses to it. A clearing that waits for Django first has to have begun well after (`ANSWER_ARRIVES_MS`), as its answer
can come after a sign-in that no longer brought the ended session, and so left no note on it.

What is not the shopper's identity stays out of the session: the cart has a cookie of its own (`cart_session.py`).
"""

import time
import uuid
from collections.abc import Awaitable, Callable
from typing import Any, Final, Literal, TypedDict

from app.core.context import RequestContext
from app.core.django_limits import WRITE_LIMIT_MS
from app.core.log import log
from app.core.note_in_time import note_in_time
from app.core.sealed_cookie import seal, unseal
from app.core.storage import cache_storage
from app.settings import get_settings

type Session = dict[str, Any]

# Longer than any request lives.
_ENDING_KEPT_S: Final = 10 * 60
# A request that began this long after a session ended had the time to be sent without it.
ANSWER_ARRIVES_MS: Final = 10_000
# By when it usually has: what is asked again then mostly brings the new session.
ANSWER_USUALLY_ARRIVES_MS: Final = 1_000
_PURPOSE: Final = "user-session"


class Ending(TypedDict):
    """`moved`: a sign-in, a sign-out, new tokens. `expired`: allauth no longer knows the session."""

    at: float
    by: Literal["moved", "expired"]


class Change(TypedDict):
    """A change that may end the session: when it began, or when it was `over`."""

    at: float
    over: bool


class _Unknown:
    """The storage cannot say how a generation ended."""


_UNKNOWN: Final = _Unknown()


def _now() -> float:
    return time.time() * 1000


def request_began_at(ctx: RequestContext) -> float:
    return ctx.began_at


# --- the cookie ---


def request_has_session(ctx: RequestContext) -> bool:
    """Whether the request carries a session, WITHOUT creating one.

    One written earlier in this request is its session too; the expiring cookie of a cleared one is not.
    """
    name = get_settings().session_name
    return bool(ctx.cookie(name)) or bool(ctx.written_cookie(name))


def _load(ctx: RequestContext) -> dict[str, Any]:
    """The request's session `{id, createdAt, data}`, minted (and sent) when it has none that can be read."""
    held = getattr(ctx.state, "session", None)
    if held is not None:
        return held
    sent = ctx.cookie(get_settings().session_name)
    opened = unseal(sent, _PURPOSE) if sent else None
    if isinstance(opened, dict) and opened.get("id"):
        ctx.state.session = opened
        return opened
    ctx.state.session = {"id": str(uuid.uuid4()), "createdAt": round(_now()), "data": {}}
    _send(ctx)
    return ctx.state.session


def _send(ctx: RequestContext) -> None:
    settings = get_settings()
    ctx.set_cookie(
        settings.session_name,
        seal(ctx.state.session, _PURPOSE),
        max_age=settings.session_max_age,
        http_only=True,
        secure=True,
        same_site="lax",
    )


async def get_user_session(ctx: RequestContext) -> Session:
    """The session's data and its `id`. It CREATES one for a request without: reads use `read_user_session`."""
    session = _load(ctx)
    return {**session["data"], "id": session["id"]}


async def read_user_session(ctx: RequestContext) -> Session:
    """What the request's session holds, WITHOUT creating one: empty when the request carries none.

    Every read goes through here: a read that mints a session sends every anonymous visitor a cookie, and an answer
    that sets a cookie is never cached at the edge.
    """
    return await get_user_session(ctx) if request_has_session(ctx) else {}


async def replace_user_session(ctx: RequestContext, data: Session) -> None:
    """Write `data` as the whole of the session. Only `write_user_session` may ask: it knows whether it still may."""
    _load(ctx)["data"] = {name: value for name, value in data.items() if value is not None or name == "user"}
    _send(ctx)


async def clear_user_session(ctx: RequestContext) -> None:
    ctx.state.session = None
    ctx.set_cookie(get_settings().session_name, "", max_age=get_settings().session_max_age, http_only=True, secure=True)


# --- generations ---


def _ending_key(generation: str) -> str:
    return f"session-ending:{generation}"


def _change_key(generation: str) -> str:
    return f"session-change:{generation}"


async def _session_of(ctx: RequestContext) -> tuple[Session, str]:
    """The session without its id, and the generation it belongs to."""
    session = await get_user_session(ctx)
    identity = session.pop("id")
    return session, (session.get("secure") or {}).get("generation") or identity


async def _ending_of(generation: str) -> Ending | _Unknown | None:
    """How the generation ended, `None` while it goes on."""
    try:
        return await note_in_time(cache_storage().get_item(_ending_key(generation)))
    except Exception as error:
        log.error(action="session:ending-unread", error=error)
        return _UNKNOWN


async def _note_ending(generation: str, by: Literal["moved", "expired"]) -> None:
    try:
        ending: Ending = {"at": _now(), "by": by}
        await note_in_time(cache_storage().set_item(_ending_key(generation), ending, _ENDING_KEPT_S))
    except Exception as error:
        # The sign-in or sign-out itself goes on: only its late answers are not told.
        log.error(action="session:ending-unwritten", error=error)


def _moved_before(ctx: RequestContext, ending: Ending | _Unknown | None, grace: float = 0) -> bool:
    """Whether a sign-in, a sign-out or new tokens ended the session after this request began (plus `grace`)."""
    return isinstance(ending, dict) and ending["by"] == "moved" and _began_before(ctx, ending, grace)


def _began_before(ctx: RequestContext, ending: Ending, grace: float = 0) -> bool:
    if grace:
        return request_began_at(ctx) < ending["at"] + grace
    return request_began_at(ctx) <= ending["at"]


async def while_session_may_change[T](ctx: RequestContext, change: Callable[[], Awaitable[T]]) -> T:
    """Run `change`, which may give the shopper new tokens or end their session, and note that it is under way.

    Django takes the old token no more before it has answered, so another request can be refused for it before there is
    an ending to note. The end of a change writes the note again, for as long as an answer may still be on its way, and
    never takes it back: two tabs may change the session at once.
    """
    session = await read_user_session(ctx)
    if not (session.get("secure") or {}).get("accessToken"):
        return await change()
    _, generation = await _session_of(ctx)
    await _note_change(generation, over=False, kept_ms=WRITE_LIMIT_MS)
    try:
        return await change()
    finally:
        await _note_change(generation, over=True, kept_ms=ANSWER_ARRIVES_MS)


async def _note_change(generation: str, *, over: bool, kept_ms: int) -> None:
    try:
        change: Change = {"at": _now(), "over": over}
        await note_in_time(cache_storage().set_item(_change_key(generation), change, kept_ms / 1000))
    except Exception as error:
        log.error(action="session:change-unwritten", error=error)


async def _change_of(generation: str) -> Change | None:
    """The change under way, or ended so lately that a refusal of the token may be of its time."""
    try:
        return await note_in_time(cache_storage().get_item(_change_key(generation)))
    except Exception as error:
        log.error(action="session:change-unread", error=error)
        return None


def _refuse(ctx: RequestContext) -> bool:
    """Leave the browser's session as it is, taking back what this answer already carries of it."""
    log.info("auth", "The session ended while this request was out: left as it is")
    ctx.unset_response_cookie(get_settings().session_name)
    return False


async def session_moved_meanwhile(ctx: RequestContext) -> bool:
    """Whether a sign-in, a sign-out or new tokens have ended the request's session since it began."""
    if not request_has_session(ctx):
        return False
    _, generation = await _session_of(ctx)
    return _moved_before(ctx, await _ending_of(generation))


async def session_judged_in(ctx: RequestContext) -> float | None:
    """In how many milliseconds Django's refusal of the request's tokens can be judged, `None` when it can be now.

    Not while the tokens are being replaced, or were so lately that the browser may not have the new ones yet: the
    refusal then says nothing of the sign-in the shopper has now. An ending from before does not hide a change under
    way: a browser that never got its answer goes on with that session.
    """
    if not request_has_session(ctx):
        return None
    _, generation = await _session_of(ctx)
    change = await _change_of(generation)
    if change is not None and not change["over"]:
        return ANSWER_USUALLY_ARRIVES_MS
    ending = await _ending_of(generation)
    ends = [change["at"]] if change is not None else []
    if isinstance(ending, dict) and _moved_before(ctx, ending, ANSWER_ARRIVES_MS):
        ends.append(ending["at"])
    if not ends:
        return None
    passed = _now() - max(ends)
    if passed < ANSWER_USUALLY_ARRIVES_MS:
        return ANSWER_USUALLY_ARRIVES_MS
    return max(ANSWER_ARRIVES_MS - passed, ANSWER_USUALLY_ARRIVES_MS)


async def write_user_session(
    ctx: RequestContext, change: Callable[[Session], Session], *, starts: bool = False
) -> bool:
    """Write the session, as `change` makes it of the one the request has. Whether it was written.

    `starts`: the shopper did something that changes who is signed in, the tokens they go by or a sign-in under way, so
    a new generation starts with it. Not written after another request has ended the session, nor, for a write that
    starts nothing, when that cannot be known.
    """
    had = request_has_session(ctx)
    session, generation = await _session_of(ctx)
    # The browser had it before this request, so another request may have ended it.
    shared = had and getattr(ctx.state, "started_generation", None) != generation
    if starts:
        if shared:
            if _moved_before(ctx, await _ending_of(generation)):
                return _refuse(ctx)
            await _note_ending(generation, "moved")
        started = str(uuid.uuid4())
        ctx.state.started_generation = started
        changed = change(session)
        await replace_user_session(ctx, {**changed, "secure": {**(changed.get("secure") or {}), "generation": started}})
        return True
    kept = (session.get("secure") or {}).get("generation")
    changed = change(session)
    if kept:
        changed = {**changed, "secure": {**(changed.get("secure") or {}), "generation": kept}}
    await replace_user_session(ctx, changed)
    # Asked last, once the cookie is sealed: the later, the fewer endings it misses.
    return _refuse(ctx) if shared and await _ending_of(generation) is not None else True


async def end_user_session(ctx: RequestContext, by: Literal["moved", "expired"], *, at_once: bool = False) -> bool:
    """End the session and clear its cookie: `moved` when the shopper leaves, `expired` when allauth lost the session.

    Whether the browser is left without this session: not when another request has just ended it, and the browser may
    hold a newer one. `at_once`: the request asks nobody before it answers, so its answer is not a late one; it loses
    only to a sign-in or sign-out made since it began.
    """
    if not request_has_session(ctx):
        return True
    _, generation = await _session_of(ctx)
    ending = await _ending_of(generation)
    if isinstance(ending, dict):
        lost = _moved_before(ctx, ending) if at_once else _began_before(ctx, ending, ANSWER_ARRIVES_MS)
        if lost:
            return _refuse(ctx)
    await _note_ending(generation, by)
    await clear_user_session(ctx)
    return True
