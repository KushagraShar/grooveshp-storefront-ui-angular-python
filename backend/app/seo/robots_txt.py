"""`robots.txt`: what crawlers may read, and where the store's sitemaps are."""

from collections.abc import Sequence
from typing import Final

from app.shared.constants.prerender import with_locale_prefixes

# The crawlers of AI services. Each is named, so that its rules hold whatever it makes of the group for everyone.
_AI_CRAWLERS: Final = (
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-Web",
    "anthropic-ai",
    "Google-Extended",
    "PerplexityBot",
    "Perplexity-User",
    "Applebot-Extended",
    "Bytespider",
    "Amazonbot",
    "Meta-ExternalAgent",
    "Meta-ExternalFetcher",
    "CCBot",
    "cohere-ai",
    "Diffbot",
    "DuckAssistBot",
    "PetalBot",
    "YouBot",
    "Timpibot",
    "ImagesiftBot",
    "omgili",
    "omgilibot",
    "FriendlyCrawler",
)
_DISALLOWED: Final = ("/account/", "/cart", "/checkout", "/api/*")

# For a host that must not be indexed: one that names no store, or a second domain of one.
CLOSED_ROBOTS_TXT: Final = "User-agent: *\nDisallow: /\n"


def _rules(directive: str, paths: Sequence[str]) -> list[str]:
    return [f"{directive}: {path}" for route in paths for path in with_locale_prefixes(route)]


def robots_txt(sitemaps: Sequence[str]) -> str:
    """The platform's policy for every crawler, with the addresses of the store's own `sitemaps`."""
    disallowed = _rules("Disallow", _DISALLOWED)
    return "\n".join(
        [
            "# START nuxt-robots (indexable)",
            "User-agent: *",
            *disallowed,
            "",
            *(f"User-agent: {crawler}" for crawler in _AI_CRAWLERS),
            *_rules("Allow", ("/",)),
            *disallowed,
            "",
            *(f"Sitemap: {address}" for address in sitemaps),
            "# END nuxt-robots",
        ]
    )
