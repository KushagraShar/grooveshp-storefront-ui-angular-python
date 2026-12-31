"""When the request began, before anything of it is answered."""

from starlette.responses import Response

from app.core.context import RequestContext
from app.core.user_session import request_began_at


async def anonymous_session(ctx: RequestContext) -> Response | None:
    """First of all: an answer that changes the session is judged by when its request began.

    The session route itself (`app/api/session.py`) answers a visitor without a session without minting one, so
    a page served from the cache hands no cookie to someone who never signed in.
    """
    request_began_at(ctx)
    return None
