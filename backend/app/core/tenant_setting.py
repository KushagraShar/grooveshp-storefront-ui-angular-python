"""Which pages and texts a store has published, for the sitemap and the feeds.

Both fail CLOSED, `None`: a list that fails open would publish a URL the page itself then answers 404 for.
"""

from typing import Any

from app.core.api import read_every_record
from app.core.backend_fetch import backend_fetch_for
from app.core.log import log
from app.core.parser import parse_data_as
from app.schemas.django import BuilderPublishedIndexResponse
from app.settings import get_settings


async def published_pages_for_host(host: str) -> list[dict[str, Any]] | None:
    """Every page the store's current release has published (templates and custom pages) with when it last changed.

    Nothing downstream reports a failure, so it is logged here.
    """
    try:
        answer = await backend_fetch_for(host)(f"{get_settings().api_base_url}/builder/published")
        return parse_data_as(answer, BuilderPublishedIndexResponse)["pages"]
    except Exception as error:
        message = "Published pages unreadable; no custom page or brand page is listed"
        log.warn("sitemap", message, host=host, error=str(error))
        return None


async def published_content_locales_for_host(host: str) -> dict[str, set[str]] | None:
    """Every published text of the store by its slug, with the locales it is written in.

    The locales matter: elsewhere the page is shown in the language it exists in, with a canonical link to THAT
    locale's address, and a sitemap lists canonical addresses only. A text written in none has no page, and no entry.
    """
    try:
        pages = await read_every_record(
            host,
            f"{get_settings().api_base_url}/content-page",
            lambda page: (page["slug"], set(page["translatedLocales"])),
        )
    except Exception:
        return None
    return {slug: locales for slug, locales in pages if locales}
