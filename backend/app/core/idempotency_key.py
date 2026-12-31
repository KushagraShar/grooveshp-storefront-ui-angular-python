"""The `Idempotency-Key` of a request that creates something: Django answers a repeated one with the first outcome."""

import re
from typing import Final

from app.core.context import RequestContext
from app.core.validation import request_validation_error

IDEMPOTENCY_KEY_HEADER: Final = "Idempotency-Key"
_UUID_RE: Final = re.compile(
    r"^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}"
    r"|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$",
    re.IGNORECASE,
)


def idempotency_key_headers(ctx: RequestContext) -> dict[str, str]:
    """The header to forward, or none when the browser sent none. One that is no UUID is a malformed request: a 400."""
    sent = ctx.header(IDEMPOTENCY_KEY_HEADER)
    if sent is None:
        return {}
    if not _UUID_RE.match(sent):
        raise request_validation_error(
            [{"code": "invalid_format", "format": "uuid", "path": [], "message": "Invalid UUID"}]
        )
    return {IDEMPOTENCY_KEY_HEADER: sent}
