"""Django's `/builder` API as the staff member of a request: what almost every `/api/builder` route is made of."""

from collections.abc import Mapping
from typing import Any

from app.builder.session import require_builder_staff
from app.core.backend_fetch import backend_fetch
from app.core.context import RequestContext
from app.core.validation import validate_request
from app.schemas.builder import BuilderRevisionHeaders
from app.settings import get_settings


class StaffApi:
    def __init__(self, ctx: RequestContext, headers: Mapping[str, str]) -> None:
        self._ctx = ctx
        self.headers = dict(headers)

    async def fetch(
        self,
        path: str,
        *,
        method: str = "GET",
        query: Mapping[str, Any] | None = None,
        body: Any = None,
        revision: str | None = None,
    ) -> Any:
        """Django's answer at `path`. `revision` is what a change is made against, sent as `If-Match`."""
        headers = self.headers if revision is None else {**self.headers, "If-Match": revision}
        url = f"{get_settings().api_base_url}{path}"
        return await backend_fetch(self._ctx)(url, method=method, query=query, body=body, headers=headers)


def staff_api(ctx: RequestContext) -> StaffApi:
    """The API for the signed-in staff member, 401 without one. The answer is theirs alone, so nothing may keep it."""
    ctx.response_headers["Cache-Control"] = "private, no-store"
    return StaffApi(ctx, require_builder_staff(ctx).headers)


def request_revision(ctx: RequestContext) -> str:
    """The revision of the request's `If-Match`, 400 for one that is none."""
    sent = ctx.header("if-match")
    headers = validate_request({} if sent is None else {"if-match": sent}, BuilderRevisionHeaders)
    return headers["if-match"]
