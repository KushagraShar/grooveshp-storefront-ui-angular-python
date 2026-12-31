"""The level a browser's log event is printed at, settled where every one of them arrives.

A `fetch` that got no response at all is the visitor's connection failing, not our code: it goes out as a warning,
whichever place in the app reported it.
"""

from typing import Any, Final

from app.shared.utils.connection_failure import is_chunk_load_message, is_no_response_message

# How deep a `cause` chain is followed.
_MAX_CAUSE_DEPTH: Final = 6


def is_connection_failure(error: object, depth: int = 0) -> bool:
    """Whether the error, or one of its causes, is a chunk that would not download or a request without a response.

    An error that carries a status had a response, so it is not one. Angular reports status 0 where there was none.
    """
    if not isinstance(error, dict) or depth > _MAX_CAUSE_DEPTH:
        return False
    status = error.get("status")
    if isinstance(status, int | float) and not isinstance(status, bool):
        return status == 0
    said = error.get("message")
    message = said if isinstance(said, str) else ""
    if error.get("name") == "ChunkLoadError" or is_chunk_load_message(message) or is_no_response_message(message):
        return True
    return is_connection_failure(error.get("cause"), depth + 1)


def warn_on_connection_failure(event: dict[str, Any]) -> None:
    if event.get("level") == "error" and is_connection_failure(event.get("error")):
        event["level"] = "warn"
