"""The two failures a route may raise. How each is answered is `app/core/error.py`'s."""

from collections.abc import Mapping
from typing import Any


class HttpError(Exception):
    """An answer that is an error (h3's `createError`): `status`, a short `status_text` and optional `data`.

    `message` is what a person may read; without one the answer uses the status text.
    """

    def __init__(
        self,
        status: int,
        message: str | None = None,
        data: Any = None,
        *,
        status_text: str | None = None,
        headers: Mapping[str, str] | None = None,
    ) -> None:
        self.status = status
        self.status_text = status_text
        self.message = message or status_text or ""
        self.data = data
        self.headers = dict(headers or {})
        super().__init__(self.message)


class FetchError(Exception):
    """An upstream call that failed: with Django's status and body, or without either when no answer came."""

    def __init__(
        self,
        status: int | None,
        data: Any = None,
        headers: Mapping[str, str] | None = None,
        *,
        status_text: str = "",
        message: str = "",
    ) -> None:
        self.status = status
        self.status_text = status_text
        self.data = data
        self.headers = dict(headers or {})
        self.message = message or f"{status if status is not None else '<no response>'} {status_text}".strip()
        super().__init__(self.message)
