"""Structured logging: one JSON object per line on stdout, and one "wide event" per request.

`log.warn(tag="tenant", message="...", domain=host)` writes a line at once. Fields a request learns on its way are set
on its own event (`ctx.log.set(...)`) and go out as one line when the request ends (`BoundLog.emit`), so what a request
did reads in one place. Never log a raw User-Agent, a query string or a value a person typed.
"""

import random
import sys
import time
import traceback
from datetime import UTC, datetime
from typing import Any, Final

import orjson

from app.settings import get_settings

SERVICE: Final = "grooveshop-storefront"
_LEVELS: Final = {"trace": 10, "debug": 10, "info": 20, "warn": 30, "error": 40, "fatal": 40}


def _plain(value: Any) -> Any:
    """What orjson cannot write by itself: an error as its name, message and stack, anything else as text."""
    if isinstance(value, BaseException):
        return {
            "name": type(value).__name__,
            "message": str(value),
            "stack": "".join(traceback.format_exception(value, limit=-8)),
        }
    return str(value)


def _write(level: str, fields: dict[str, Any]) -> None:
    settings = get_settings()
    if _LEVELS[level] < _LEVELS.get(settings.log_level.lower(), 20):
        return
    line = {
        "timestamp": datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "level": level,
        "service": SERVICE,
        **({"environment": settings.public_environment} if settings.public_environment else {}),
        **{name: value for name, value in fields.items() if value is not None},
    }
    # As bytes: a console with a code page of its own (Windows) refuses the store's Greek texts.
    sys.stdout.buffer.write(
        orjson.dumps(line, default=_plain, option=orjson.OPT_NON_STR_KEYS | orjson.OPT_APPEND_NEWLINE)
    )
    sys.stdout.flush()


def write_client_event(event: dict[str, Any]) -> None:
    """Write a browser's event, checked and redacted (`app/api/client_log.py`), with its own level and time."""
    _write(event["level"], event)


class Log:
    """The four levels, each `(tag, message, **fields)` with everything optional."""

    def _line(self, level: str, tag: str | None, message: str | None, fields: dict[str, Any]) -> None:
        _write(level, {"tag": tag, "message": message, **fields})

    def debug(self, tag: str | None = None, message: str | None = None, **fields: Any) -> None:
        self._line("debug", tag, message, fields)

    def info(self, tag: str | None = None, message: str | None = None, **fields: Any) -> None:
        self._line("info", tag, message, fields)

    def warn(self, tag: str | None = None, message: str | None = None, **fields: Any) -> None:
        self._line("warn", tag, message, fields)

    def error(self, tag: str | None = None, message: str | None = None, **fields: Any) -> None:
        self._line("error", tag, message, fields)


log = Log()

# Requests whose event is kept whatever the sampling says: the ones a person's order or sign-in hangs on.
_KEPT_PATHS: Final = ("/api/cart", "/api/orders", "/api/_allauth", "/api/analytics")
_KEPT_DURATION_MS: Final = 1000
_KEPT_STATUS: Final = 400


def _is_under(path: str, prefix: str) -> bool:
    return path == prefix or path.startswith(f"{prefix}/")


class BoundLog(Log):
    """One request's log: its own lines carry the request's id, and `emit` writes its wide event."""

    def __init__(self, request_id: str, method: str, path: str) -> None:
        self.request_id = request_id
        self._fields: dict[str, Any] = {"method": method, "path": path, "requestId": request_id}
        self._level: str | None = None
        self._started = time.perf_counter()

    def set(self, **fields: Any) -> None:
        """Add fields to the request's event; a dict is merged into the one that is there."""
        for name, value in fields.items():
            known = self._fields.get(name)
            if isinstance(known, dict) and isinstance(value, dict):
                known.update(value)
            else:
                self._fields[name] = value

    def set_level(self, level: str) -> None:
        self._level = level

    def fields(self) -> dict[str, Any]:
        return dict(self._fields)

    def _line(self, level: str, tag: str | None, message: str | None, fields: dict[str, Any]) -> None:
        super()._line(level, tag, message, {"requestId": self.request_id, **fields})

    def emit(self, status: int, error: BaseException | None = None) -> None:
        """Write the request's event: a 5xx is an error, a 4xx a warning, and in production 1 in 10 of the rest."""
        duration = round((time.perf_counter() - self._started) * 1000)
        level = self._level or ("error" if status >= 500 else "warn" if status >= 400 else "info")
        if not self._is_kept(level, status, duration):
            return
        event = {**self._fields, "status": status, "duration": duration}
        if error is not None:
            event["error"] = {"name": type(error).__name__, "message": str(error)}
        _write(level, event)

    def _is_kept(self, level: str, status: int, duration: int) -> bool:
        settings = get_settings()
        if not settings.is_production or level != "info" or status >= _KEPT_STATUS or duration >= _KEPT_DURATION_MS:
            return True
        if any(_is_under(str(self._fields["path"]), prefix) for prefix in _KEPT_PATHS):
            return True
        return random.random() * 100 < settings.log_info_sample_rate
