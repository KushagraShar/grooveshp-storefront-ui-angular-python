"""The store's sitemap, and what becomes of one that must not be kept or served."""

from dataclasses import dataclass
from typing import Any, Final

from starlette.responses import Response

from app.core.api import SITEMAP_MAX_ADDRESSES
from app.core.context import RequestContext
from app.core.log import log
from app.seo.site import store_origin
from app.seo.sitemap_document import SitemapEntry, sitemap_xml, sorted_entries
from app.seo.sitemap_pages import store_pages

# The most one file may hold besides its addresses, uncompressed. A search engine takes none of a file past either.
SITEMAP_MAX_BYTES: Final = 50 * 1024 * 1024
# The part of a limit at which a file is reported: early enough to split it before it is refused.
_REPORTED_FROM: Final = 0.8
# How long a crawler is asked to wait before it asks for an incomplete sitemap again.
SITEMAP_RETRY_AFTER_SECONDS: Final = 300


def incomplete_sitemap(body: str, media_type: str) -> Response:
    """A sitemap that no cache may keep: a list of the store could not be read, or the file is too large.

    A 503, so whoever holds the last good one keeps serving it, and a crawler comes back later instead of reading the
    pages that are missing as gone.
    """
    headers = {"retry-after": str(SITEMAP_RETRY_AFTER_SECONDS)}
    return Response(body, status_code=503, media_type=media_type, headers=headers)


@dataclass(frozen=True, slots=True)
class Sitemap:
    entries: list[SitemapEntry]
    xml: str
    is_complete: bool


def _fits(host: str, addresses: int, size: int) -> bool:
    """Whether one file may hold the sitemap, telling of it before it no longer does.

    Near a limit is a warning, for an alert of its own: the file is a good one, and an error at every build of it would
    fail each release meanwhile, the one that splits it too.
    """
    used = max(addresses / SITEMAP_MAX_ADDRESSES, size / SITEMAP_MAX_BYTES)
    if used < _REPORTED_FROM:
        return True
    fields: dict[str, Any] = {
        "host": host,
        "addresses": addresses,
        "maxAddresses": SITEMAP_MAX_ADDRESSES,
        "bytes": size,
        "maxBytes": SITEMAP_MAX_BYTES,
    }
    if used > 1:
        message = "A store's sitemap is larger than one file may be, and is not served"
        log.error("sitemap-too-large", message, **fields)
        return False
    log.warn("sitemap-near-limit", "A store's sitemap is close to the most one file may hold", **fields)
    return True


async def build_sitemap(ctx: RequestContext) -> Sitemap:
    """The sitemap of the request's store: every page of it, in every language it serves."""
    found = await store_pages(ctx, ctx.tenant or {})
    entries = sorted_entries(found.pages, store_origin(ctx))
    xml = sitemap_xml(entries)
    fits = _fits(ctx.tenant_host, len(entries), len(xml.encode()))
    return Sitemap(entries, xml, found.is_complete and fits)
