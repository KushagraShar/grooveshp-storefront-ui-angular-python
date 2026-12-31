"""The staff member's sign-in to the page builder on this store's host."""

from typing import Any

from fastapi import APIRouter

from app.builder.session import (
    BuilderStaff,
    clear_builder_session,
    read_builder_session,
    require_builder_staff,
    write_builder_session,
)
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.exceptions import FetchError, HttpError
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas.builder import BuilderSession, BuilderSessionBody
from app.settings import get_settings

router = APIRouter(prefix="/api/builder/session")


def _staff_session_url() -> str:
    return f"{get_settings().api_base_url}/builder/staff-session"


def _never_kept(ctx: RequestContext) -> None:
    ctx.response_headers["Cache-Control"] = "private, no-store"


@router.get("")
async def get_session(ctx: Ctx) -> Any:
    """Who is signed in, or `{session: null}`. Always 200: opening the editor signed out is no error."""
    _never_kept(ctx)
    session = read_builder_session(ctx)
    return {"session": session and {"staff": session["staff"], "expiresAt": session["expiresAt"]}}


@router.post("")
async def create_session(ctx: Ctx) -> Any:
    """Exchange the single-use ticket of Django's admin ("Edit storefront") for a short-lived staff token.

    The token goes into the sealed cookie and nowhere else: the browser is told who signed in and until when. A used or
    expired ticket is Django's 400 `invalid_ticket`.
    """
    _never_kept(ctx)
    body = await validated_body(ctx, BuilderSessionBody)
    response = await backend_fetch(ctx)(_staff_session_url(), method="POST", body=body)
    session = parse_data_as(response, BuilderSession)
    write_builder_session(ctx, session)
    return {"staff": session["staff"], "expiresAt": session["expiresAt"]}


def _signed_in_staff(ctx: RequestContext) -> BuilderStaff | None:
    try:
        return require_builder_staff(ctx)
    except HttpError:
        return None


@router.delete("")
async def delete_session(ctx: Ctx) -> None:
    """Sign out: the token is revoked at Django and the cookie expires. The customer session is untouched.

    A 401 or 404 of Django's means that the token is gone already, which is what was asked for. Any other failure still
    expires the cookie and then fails the request, so the caller knows that the token may live on until it expires.
    """
    _never_kept(ctx)
    staff = _signed_in_staff(ctx)
    clear_builder_session(ctx)
    if staff is None:
        return
    try:
        await backend_fetch(ctx)(_staff_session_url(), method="DELETE", headers=staff.headers)
    except FetchError as error:
        if error.status not in (401, 404):
            raise
