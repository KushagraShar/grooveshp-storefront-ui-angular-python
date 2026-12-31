"""Who asks and for what: the headers the storefront's server sends with every call, and the bodies it posts."""

import json
from dataclasses import dataclass
from email.parser import BytesParser
from email.policy import HTTP
from typing import Annotated, Any

from fastapi import Depends, Request

from .domain.builder import STAFF_TOKEN, Builder
from .http import ApiError, Params, Row
from .state import State
from .text import LOCALES

STAFF_SCHEME = "StaffBearer"


@dataclass(frozen=True)
class Visitor:
    """The caller, as the headers name them."""

    state: State
    host: str
    locale: str
    user: int | None
    cart_id: str | None
    session_token: str | None
    staff_role: str | None

    def signed_in(self) -> int:
        """The user's id, or the API's 401 for a visitor who is nobody."""
        if self.user is None:
            raise ApiError(401, "Authentication credentials were not provided.", "not_authenticated")
        return self.user

    def only(self, user: int) -> int:
        """Lets a user at their own account alone."""
        if self.signed_in() != user:
            raise ApiError(403, "You do not have permission to perform this action.", "permission_denied")
        return user

    def staff(self, *, editing: bool = False) -> Builder:
        """The builder of the caller's store, for a member of its staff."""
        if self.staff_role is None:
            raise ApiError(401, "Authentication credentials were not provided.", "not_authenticated")
        if editing and self.staff_role == "staff":
            raise ApiError(403, "Your role may look at the pages, not change them.", "permission_denied")
        return self.builder

    @property
    def builder(self) -> Builder:
        return self.state.builders[self.state.store.tenant(self.host)["schemaName"]]


def _visitor(request: Request) -> Visitor:
    state: State = request.app.state.mock
    headers = request.headers
    scheme, _, token = headers.get("authorization", "").partition(" ")
    user = state.identity.bearer(token) if scheme == "Bearer" else None
    if scheme == "Bearer" and user is None:
        raise ApiError(401, "Invalid token.", "authentication_failed")
    is_staff = scheme == STAFF_SCHEME and token.startswith(STAFF_TOKEN)
    locale = headers.get("x-language", "el")
    host = headers.get("x-forwarded-host", "").split(":")[0]
    return Visitor(
        state=state,
        host=state.store.known_host(host),
        locale=locale if locale in LOCALES else "el",
        user=user,
        cart_id=headers.get("x-cart-id"),
        session_token=headers.get("x-session-token"),
        staff_role=token.removeprefix(f"{STAFF_TOKEN}-") if is_staff else None,
    )


@dataclass(frozen=True)
class Upload:
    """A file of a form."""

    name: str
    mime: str
    content: bytes


async def _body(request: Request) -> Row:
    """The JSON object or the form of the request; empty when it has no body.

    A form is read by the standard library's MIME parser: the backend's environment, which this tool shares, has no
    multipart package.
    """
    raw = await request.body()
    kind = request.headers.get("content-type", "")
    if not raw:
        return {}
    if not kind.startswith("multipart/form-data"):
        return json.loads(raw)
    message = BytesParser(policy=HTTP).parsebytes(b"Content-Type: " + kind.encode() + b"\r\n\r\n" + raw)
    form: Row = {}
    for part in message.iter_parts():
        name = part.get_param("name", header="content-disposition")
        payload = part.get_payload(decode=True)
        content = payload if isinstance(payload, bytes) else b""
        filename = part.get_filename()
        form[str(name)] = Upload(filename, part.get_content_type(), content) if filename else content.decode()
    return form


Caller = Annotated[Visitor, Depends(_visitor)]
Body = Annotated[dict[str, Any], Depends(_body)]
Query = Annotated[Params, Depends(Params)]
