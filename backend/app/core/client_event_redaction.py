"""What of a browser's log event may reach the logs.

A browser logs the failed response it got, and a field error often echoes what the customer typed: an email, a phone
number, an address. So this is an ALLOWLIST, not a list of what to remove. A value survives only as a field NAME, a
`code` / `reason` / `type` / `param` holding an identifier, or an HTTP status with its phrase; every other value, of
any type, is replaced. Objects and lists are walked for the names and codes inside them, never kept.
"""

import re
from typing import Any, Final

# What replaces a value that is not on the allowlist.
REDACTED_BODY: Final = "<redacted:body>"

_IDENTIFIER_KEYS: Final = frozenset({"code", "reason", "type", "param"})
_STATUS_KEYS: Final = frozenset({"status", "statusCode"})
# `snake_case` or `camelCase`: an identifier, never prose, a number or an address.
_IDENTIFIER: Final = re.compile(r"[A-Za-z][A-Za-z0-9_]{0,63}")
# Letters and single spaces ("Bad Request").
_STATUS_TEXT: Final = re.compile(r"[A-Za-z]+(?: [A-Za-z]+){0,3}")
_FIELD_NAME: Final = re.compile(r"[A-Za-z0-9_.-]+")
_MAX_KEY_LENGTH: Final = 64
_MAX_STATUS_TEXT_LENGTH: Final = 40
_MAX_DEPTH: Final = 6


def _is_whole_number(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_kept(key: str, value: Any) -> bool:
    if isinstance(value, str):
        if key in _IDENTIFIER_KEYS:
            return _IDENTIFIER.fullmatch(value) is not None
        is_phrase = len(value) <= _MAX_STATUS_TEXT_LENGTH and _STATUS_TEXT.fullmatch(value) is not None
        return key == "statusText" and is_phrase
    return key in _STATUS_KEYS and _is_whole_number(value) and 100 <= value <= 599


def redact_body(value: Any, depth: int = 0) -> Any:
    if depth > _MAX_DEPTH:
        return REDACTED_BODY
    if isinstance(value, list):
        return [redact_body(item, depth + 1) for item in value]
    if not isinstance(value, dict):
        return REDACTED_BODY
    kept: dict[str, Any] = {}
    for key, entry in value.items():
        # A key that is not an identifier is not a field name: it is data.
        if len(key) > _MAX_KEY_LENGTH or not _FIELD_NAME.fullmatch(key):
            continue
        if isinstance(entry, list | dict):
            kept[key] = redact_body(entry, depth + 1)
        else:
            kept[key] = entry if _is_kept(key, entry) else REDACTED_BODY
    return kept


def _redact_error_data(error: dict[str, Any], depth: int = 0) -> None:
    if "data" in error:
        error["data"] = redact_body(error["data"])
    if isinstance(error.get("cause"), dict) and depth < _MAX_DEPTH:
        _redact_error_data(error["cause"], depth + 1)


def redact_client_event_error(event: dict[str, Any]) -> None:
    """Redact, in place, the body an error carries, or the whole value where a site logs the body itself."""
    if "error" not in event:
        return
    error = event["error"]
    if not isinstance(error, dict):
        event["error"] = REDACTED_BODY
    elif isinstance(error.get("stack"), str) or isinstance(error.get("name"), str):
        _redact_error_data(error)
    else:
        event["error"] = redact_body(error)


# --- the browser's report of its slowest interaction (INP) ---

_INP_CHOICES: Final = {
    "rating": frozenset({"good", "needs-improvement", "poor"}),
    "loadState": frozenset({"loading", "dom-interactive", "dom-content-loaded", "complete"}),
}
_INP_INTERACTION_TYPES: Final = frozenset({"pointer", "keyboard"})
_INP_SUBPARTS: Final = frozenset({"input-delay", "processing-duration", "presentation-delay"})
_INP_REQUIRED_DURATIONS: Final = (
    "value",
    "inputDelay",
    "processingDuration",
    "presentationDelay",
    "longAnimationFrames",
)
_INP_OPTIONAL_DURATIONS: Final = (
    "totalScriptDuration",
    "totalStyleAndLayoutDuration",
    "totalPaintDuration",
    "totalUnattributedDuration",
)
# Anything over this is not a measurement: the page is gone by then.
_MAX_INP_MS: Final = 600_000
# web-vitals' own bound on a selector.
_MAX_SELECTOR_LENGTH: Final = 100
_MAX_SCRIPT_TEXT_LENGTH: Final = 300
_MAX_ROUTE_LENGTH: Final = 128
# Tag names, ids and classes joined by `>`. Tailwind's classes carry most of ASCII, so: printable, no space or quote.
_SELECTOR: Final = re.compile(r"[!#-&(-~]+")
# A route's name (`blog-post-id-slug___el`), never an address: one can hold the key of a password reset.
_ROUTE_NAME: Final = re.compile(r"[\w-]+", re.ASCII)
# A script's file: of the build, which are all at the root, or of another origin without a query. Or `document`.
_SCRIPT_SOURCE: Final = re.compile(r"/[\w.-]+\.js|https?://[^\s?#]+|document", re.ASCII)
# What called a script: `BUTTON#id.onclick`, `Window.setTimeout`, or a script's file.
_SCRIPT_INVOKER: Final = re.compile(r"[\w#.:\[\]-]+|/[\w.-]+\.js|https?://[^\s?#]+", re.ASCII)
_IDENTIFIER_TEXT: Final = re.compile(r"[\w$.-]{1,128}", re.ASCII)


def _is_duration(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 0 <= value <= _MAX_INP_MS


def _kept_text(value: object, pattern: re.Pattern[str], max_length: int) -> str | None:
    return value if isinstance(value, str) and len(value) <= max_length and pattern.fullmatch(value) else None


def _kept_longest_script(value: object) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        return None
    source = (
        "" if value.get("source") == "" else _kept_text(value.get("source"), _SCRIPT_SOURCE, _MAX_SCRIPT_TEXT_LENGTH)
    )
    invoker = _kept_text(value.get("invoker"), _SCRIPT_INVOKER, _MAX_SCRIPT_TEXT_LENGTH)
    invoker_type = _kept_text(value.get("invokerType"), _IDENTIFIER_TEXT, _MAX_KEY_LENGTH)
    durations = {name: value.get(name) for name in ("duration", "forcedStyleAndLayout")}
    if source is None or invoker is None or invoker_type is None or value.get("subpart") not in _INP_SUBPARTS:
        return None
    if not all(_is_duration(duration) for duration in durations.values()):
        return None
    function_name = _kept_text(value.get("functionName"), _IDENTIFIER_TEXT, _MAX_KEY_LENGTH)
    return {
        "source": source,
        "invoker": invoker,
        "invokerType": invoker_type,
        **({"functionName": function_name} if function_name else {}),
        "subpart": value["subpart"],
        **durations,
    }


def redact_client_inp_report(event: dict[str, Any]) -> None:
    """Rebuild an INP report from the fields one has, each checked against its shape, in place.

    An unknown field is dropped, and a known one that does not have its shape with it. A report without its value,
    rating, load state or phase timings is replaced.
    """
    if event.get("action") != "client:inp" or "inp" not in event:
        return
    inp = event["inp"]
    if (
        not isinstance(inp, dict)
        or not all(_is_duration(inp.get(name)) for name in _INP_REQUIRED_DURATIONS)
        or not all(inp.get(name) in choices for name, choices in _INP_CHOICES.items())
    ):
        event["inp"] = REDACTED_BODY
        return
    durations = (*_INP_REQUIRED_DURATIONS, *_INP_OPTIONAL_DURATIONS)
    kept: dict[str, Any] = {name: inp[name] for name in durations if _is_duration(inp.get(name))}
    kept |= {name: inp[name] for name in _INP_CHOICES}
    if route := _kept_text(inp.get("route"), _ROUTE_NAME, _MAX_ROUTE_LENGTH):
        kept["route"] = route
    if inp.get("interactionType") in _INP_INTERACTION_TYPES:
        kept["interactionType"] = inp["interactionType"]
    if target := _kept_text(inp.get("target"), _SELECTOR, _MAX_SELECTOR_LENGTH):
        kept["target"] = target
    if longest_script := _kept_longest_script(inp.get("longestScript")):
        kept["longestScript"] = longest_script
    event["inp"] = kept
