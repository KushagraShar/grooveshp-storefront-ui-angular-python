"""The guard of the routes only Django calls, server to server."""

import hmac

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.log import log
from app.settings import get_settings


def require_internal_token(ctx: RequestContext, tag: str) -> None:
    """401 without the shared secret in `X-Cache-Purge-Token`, and when none is configured at all.

    An unconfigured server so refuses everything instead of nothing. `tag` names the caller in the log line.
    """
    expected = get_settings().cache_purge_token
    supplied = ctx.header("x-cache-purge-token") or ""
    if not expected or not supplied or not hmac.compare_digest(expected.encode(), supplied.encode()):
        log.warn(tag, "Rejected: invalid token", ip=ctx.client_ip)
        raise HttpError(401, status_text="Unauthorized")
