"""The browser's own log lines (`/api/_evlog/ingest`), written beside the server's without what a customer typed.

Unauthenticated by design. The origin check only keeps other sites' browsers out, so an event is untrusted input: it is
capped, rate limited, checked and redacted before it reaches a log.
"""

import random
import re
import time
from datetime import UTC, datetime
from typing import Any, Final, NoReturn
from urllib.parse import urlsplit

from fastapi import APIRouter

from app.core.client_event_level import warn_on_connection_failure
from app.core.client_event_redaction import redact_client_event_error, redact_client_inp_report
from app.core.client_facts import client_facts
from app.core.context import Ctx, RequestContext
from app.core.exceptions import HttpError
from app.core.log import write_client_event
from app.core.rate_limit import RateLimit, enforce_rate_limit
from app.core.read_capped_json import read_capped_json
from app.settings import get_settings

router = APIRouter()

# Well above a shopper's pace: the browser sends one event per request, and logs only deliberately. It never retries,
# so past the limit it loses its own lines and nothing else.
_LIMIT = RateLimit("evlog-ingest", window_seconds=60, max_requests=60)
_MAX_BYTES: Final = 32 * 1024
_LEVELS: Final = ("info", "error", "warn", "debug", "fatal", "trace")
_ISO_MOMENT: Final = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z")
_OLDEST_MS: Final = datetime(2000, 1, 1, tzinfo=UTC).timestamp() * 1000
_DAY_MS: Final = 24 * 60 * 60 * 1000


def _refuse(status: int, reason: str) -> NoReturn:
    raise HttpError(status, reason, status_text=reason)


def _require_own_origin(ctx: RequestContext) -> None:
    sent_from = ctx.header("origin") or ctx.header("referer")
    if not sent_from:
        _refuse(403, "Missing origin header")
    if urlsplit(sent_from).netloc != ctx.host:
        _refuse(403, "Invalid origin")


def _moment_of(value: object) -> str:
    """The event's time as ISO 8601: it comes as that, or as milliseconds."""
    if value is None:
        _refuse(400, "Missing required field: timestamp")
    if isinstance(value, int | float) and not isinstance(value, bool):
        if not _OLDEST_MS <= value <= time.time() * 1000 + _DAY_MS:
            _refuse(400, "Invalid timestamp: value out of reasonable range")
        moment = datetime.fromtimestamp(value / 1000, UTC)
        return moment.isoformat(timespec="milliseconds").replace("+00:00", "Z")
    if not isinstance(value, str):
        _refuse(400, "Invalid timestamp: must be string or number")
    try:
        if _ISO_MOMENT.fullmatch(value):
            datetime.fromisoformat(value)
            return value
    except ValueError:
        pass
    _refuse(400, "Invalid timestamp: must be a valid ISO 8601 datetime string")


def _is_sampled(level: str) -> bool:
    """Every warning and error, one `info` in ten, no `debug`; on a developer's machine all of them."""
    if not get_settings().is_production:
        return True
    rate = {"info": get_settings().log_info_sample_rate, "debug": 0.0}.get(level, 100.0)
    return random.random() * 100 < rate


@router.post("/api/_evlog/ingest")
async def ingest_client_event(ctx: Ctx) -> None:
    await enforce_rate_limit(ctx, _LIMIT)
    _require_own_origin(ctx)
    sent = await read_capped_json(ctx, _MAX_BYTES)
    if not isinstance(sent, dict):
        _refuse(400, "Invalid request body")
    moment = _moment_of(sent.get("timestamp"))
    level = sent.get("level")
    if not isinstance(level, str) or not level:
        _refuse(400, "Missing required field: level")
    if level not in _LEVELS:
        _refuse(400, f"Invalid level: must be one of {', '.join(_LEVELS)}")
    if not _is_sampled(level):
        return

    # The service and the environment are this server's to say.
    event: dict[str, Any] = {name: value for name, value in sent.items() if name not in ("service", "environment")}
    event |= {"timestamp": moment, "source": "client"}
    warn_on_connection_failure(event)
    redact_client_event_error(event)
    redact_client_inp_report(event)
    # Which browser: without it a failure only one browser has reads as ours.
    if user_agent := ctx.header("user-agent"):
        event["client"] = client_facts(user_agent, ctx.header("cf-ipcountry"))
    if ctx.tenant:
        event |= {"tenantSchema": ctx.tenant.get("schemaName"), "tenantName": ctx.tenant.get("name")}
    write_client_event(event)
