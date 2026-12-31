"""The coarse facts about a visitor's browser a log line may carry.

Never the raw User-Agent, which is detailed enough to help fingerprint a visitor, nor the full browser version; no
version of the system, which browsers freeze; and of the place only the country, the one Cloudflare sends.
"""

import re
from typing import Any, Final

_BROWSERS: Final = (
    ("Edge", re.compile(r"edg/([\d.]+)", re.IGNORECASE)),
    ("Chrome", re.compile(r"chrome/([\d.]+)", re.IGNORECASE)),
    ("Firefox", re.compile(r"firefox/([\d.]+)", re.IGNORECASE)),
    ("Safari", re.compile(r"version/([\d.]+).*safari", re.IGNORECASE)),
)
_BOT: Final = re.compile(r"bot|crawl|spider|slurp|bingpreview", re.IGNORECASE)
_IOS: Final = re.compile(r"iphone|ipad|ipod", re.IGNORECASE)


def _browser_of(user_agent: str) -> str | None:
    for name, pattern in _BROWSERS:
        if match := pattern.search(user_agent):
            return f"{name} {match[1].partition('.')[0]}".strip()
    return None


def _system_of(user_agent: str) -> str | None:
    lower = user_agent.lower()
    if "windows nt" in lower:
        return "Windows"
    if _IOS.search(lower):
        return "iOS"
    for mark, name in (("mac os x", "macOS"), ("android", "Android"), ("linux", "Linux")):
        if mark in lower:
            return name
    return None


def client_facts(user_agent: str, country: str | None = None) -> dict[str, Any]:
    """Browser with its major version, system, whether it is a bot, and the country; what is unknown is left out."""
    facts = {
        "browser": _browser_of(user_agent),
        "os": _system_of(user_agent),
        "bot": _BOT.search(user_agent) is not None,
        "country": country or None,
    }
    return {name: value for name, value in facts.items() if value is not None}
