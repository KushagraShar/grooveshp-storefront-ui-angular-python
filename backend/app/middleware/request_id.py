"""The request's id on every `/api` answer, errors included.

It is the id of the request's log lines and of its calls to Django (`X-Correlation-ID`), so a failure a shopper reports
can be followed from the browser into Django's logs. Only `/api`: a page may be replayed from the cache and by the edge
to many visitors, and an id that belongs to ONE request must never travel with a shared answer.
"""

from starlette.responses import Response

from app.core.context import RequestContext
from app.shared.constants.http import REQUEST_ID_HEADER


async def request_id(ctx: RequestContext) -> Response | None:
    if ctx.path == "/api" or ctx.path.startswith("/api/"):
        ctx.response_headers[REQUEST_ID_HEADER] = ctx.request_id
    return None
