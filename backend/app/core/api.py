"""Whole lists of Django, read page by page."""

import mimetypes
from collections.abc import Awaitable, Callable
from typing import Any, Final
from urllib.parse import urlsplit

from app.core.backend_fetch import backend_fetch_for, with_query
from app.core.cache_key import hashed_cache_key
from app.core.cached_route import cached_function
from app.core.log import log

# Most records one list read of Django returns (`src/core/pagination/page_number.py: max_page_size`).
DATA_MAX_PAGE_SIZE: Final = 100
# What one sitemap file may hold (https://www.sitemaps.org/protocol.html), and so the longest list worth reading.
SITEMAP_MAX_ADDRESSES: Final = 50_000

_IMAGE_TYPES: Final = {"jpg", "jpeg", "png", "gif", "webp", "avif"}


def get_mime_type(file_path: str) -> str:
    """The type of an image by its extension; any other file is a download."""
    extension = file_path.rpartition(".")[2].lower()
    if extension not in _IMAGE_TYPES:
        return "application/octet-stream"
    return mimetypes.types_map.get(f".{extension}", f"image/{extension}")


def _rebase_next_link(following: str, base_url: str) -> str:
    """`links.next` on the origin the first page came from.

    Django builds it from `X-Forwarded-Host`, the store's own domain, which does not serve Django's API: only its path
    and query can be trusted.
    """
    parts, base = urlsplit(following), urlsplit(base_url)
    if not parts.netloc or not base.netloc:
        return following
    return f"{base.scheme}://{base.netloc}{parts.path}{f'?{parts.query}' if parts.query else ''}"


async def read_every_record[Kept](
    tenant_host: str, url: str, keep: Callable[[dict[str, Any]], Kept], locale: str | None = None
) -> list[Kept]:
    """Every record of a list, of each only what `keep` makes of it: whole records of 10,000 products are 50 MB.

    Never a part of the list: one longer than a sitemap may be is logged and raised, as a read that failed is, so its
    caller cannot take what it got for all there is, and a list whose `next` never ends is not read for ever.
    """
    client = backend_fetch_for(tenant_host, locale)
    records: list[Kept] = []
    address: str | None = with_query(url, {"pageSize": DATA_MAX_PAGE_SIZE})
    for _ in range(SITEMAP_MAX_ADDRESSES // DATA_MAX_PAGE_SIZE):
        if address is None:
            return records
        page = await client(address)
        records.extend(keep(record) for record in page.get("results") or [])
        following = (page.get("links") or {}).get("next")
        address = _rebase_next_link(following, url) if following else None
    if address is None:
        return records
    message = "A list has more records than are read, and none of them is used"
    log.error("list-too-long", message, host=tenant_host, url=url, max=SITEMAP_MAX_ADDRESSES)
    raise RuntimeError(f"More than {SITEMAP_MAX_ADDRESSES} records at {url}")


def create_cached_fetcher[Kept](
    name: str, max_age: float, swr: bool, keep: Callable[[dict[str, Any], str], Kept]
) -> Callable[[str, str, str], Awaitable[list[Kept]]]:
    """A cached `(tenant_host, locale, url) -> records` of a whole list.

    The store and the language are sent to Django AND keyed on. The host is a segment of its own in the key, so a purge
    for one store finds it (`cache_key_belongs_to_host`). `swr`: serve the last good list through a Django outage;
    without it nothing served is older than `max_age`.
    """

    @cached_function(name, max_age, lambda host, locale, url: hashed_cache_key(f"{host}:{locale}:{url}"), swr=swr)
    async def fetch(tenant_host: str, locale: str, url: str) -> list[Kept]:
        return await read_every_record(tenant_host, url, lambda record: keep(record, locale), locale)

    return fetch
