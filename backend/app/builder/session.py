"""The page builder's staff session: sealed after Django accepted a ticket, read by the `/api/builder` routes.

It has a cookie of its own, sealed with a key of its own, apart from the customer session. `SameSite=Strict`: only a
page of this store sends it, never a link from another site. It lives as long as the staff token does.

Only the `/api/builder` routes may read it. A cached route that did would serve one staff member's view to the next
visitor; it cannot, as a cached route is handed no cookie.
"""

import math
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Final

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.parser import safe_parse
from app.core.sealed_cookie import seal, unseal
from app.schemas.builder import BuilderSession
from app.shared.constants.builder_session import BUILDER_SESSION_COOKIE, BUILDER_STAFF_AUTH_SCHEME
from app.shared.utils.builder_editor import has_builder_canvas_marker, is_builder_share_path
from app.shared.utils.csp import CspFrameAncestors

type StaffSession = dict[str, Any]
"""`{token, expiresAt, staff}`, as Django gave it for the ticket."""

_PURPOSE: Final = "builder-session"


@dataclass(frozen=True, slots=True)
class BuilderStaff:
    """The staff member a route acts for. `headers` carries their token to Django: pass it on the call."""

    staff: dict[str, Any]
    expires_at: str
    headers: dict[str, str]


def write_builder_session(ctx: RequestContext, session: StaffSession) -> None:
    """Seal `session` into the cookie, which lives until the token does."""
    expires_at = datetime.fromisoformat(session["expiresAt"]).timestamp()
    max_age = math.floor(expires_at - time.time())
    if max_age <= 0:
        raise HttpError(502, status_text="The staff session is already expired")
    ctx.set_cookie(
        BUILDER_SESSION_COOKIE,
        seal(session, _PURPOSE),
        expires=datetime.fromtimestamp(time.time() + max_age, UTC),
        http_only=True,
        secure=True,
        same_site="strict",
    )


def clear_builder_session(ctx: RequestContext) -> None:
    """End the staff session: the cookie expires."""
    ctx.delete_cookie(BUILDER_SESSION_COOKIE, http_only=True, secure=True, same_site="strict")


def read_builder_session(ctx: RequestContext) -> StaffSession | None:
    """The request's live staff session; a cookie that does not hold one is expired on the spot."""
    sent = ctx.cookie(BUILDER_SESSION_COOKIE)
    if not sent:
        return None
    is_session, session = safe_parse(unseal(sent, _PURPOSE), BuilderSession)
    if is_session and datetime.fromisoformat(session["expiresAt"]).timestamp() > time.time():
        return session
    clear_builder_session(ctx)
    return None


def require_builder_staff(ctx: RequestContext) -> BuilderStaff:
    """Who a `/api/builder` route acts for; 401 for a request without a live staff session."""
    session = read_builder_session(ctx)
    if session is None:
        raise HttpError(401, status_text="Builder sign-in required")
    return BuilderStaff(
        staff=session["staff"],
        expires_at=session["expiresAt"],
        headers={"Authorization": f"{BUILDER_STAFF_AUTH_SCHEME} {session['token']}"},
    )


async def builder_framing(ctx: RequestContext) -> CspFrameAncestors:
    """Who may frame the answer to this request.

    Any HTTPS site for a share-preview link, whose token is its only credential; the store's own pages for a page asked
    for as the editor's preview by a live staff session; nobody for the rest. Only a request marked as a preview reads
    the session, so no other page pays for it.
    """
    if is_builder_share_path(ctx.path):
        return "https"
    if not has_builder_canvas_marker(ctx.url):
        return "none"
    return "self" if read_builder_session(ctx) else "none"
