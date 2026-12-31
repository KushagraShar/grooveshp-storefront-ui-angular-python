"""What a change to builder documents purges, and the epoch that keeps a render in flight from outliving a purge.

Django names the documents (`template:home`, `page:summer-sale`, `group:header`, `theme`); the storefront knows its own
routes, so it alone turns a document into cache keys. The purge is scoped to the store by its caller.
"""

import asyncio
import re
import uuid
from collections.abc import Awaitable, Callable, Iterable, Sequence
from dataclasses import dataclass
from typing import Final

from app.core.context import RequestContext
from app.core.log import log
from app.core.storage import cache_storage
from app.core.tenant_host import request_tenant_host, tenant_host_of
from app.shared.constants.prerender import with_locale_prefixes
from app.shared.utils.builder_editor import (
    builder_document_is_private,
    builder_document_outlet,
    builder_document_path,
    builder_document_record,
    is_page_document,
    parse_builder_document_key,
)
from app.shared.utils.entity_paths import RECORD_ROUTES

# Where the rendered pages are kept, and the chrome's menus.
_PAGE_KEY_PREFIX: Final = "nitro:routes:_:"
_CHROME_KEY_PREFIX: Final = "nitro:handlers:builderChrome"

# The cached reads of a page's RECORDS. Not `builderDataMedia` (an image changes through the media library, whose purge
# is the `builder` surface's) nor `builderDataTargets` (the published pages, which only a release changes).
_RECORD_DATA_FUNCTIONS: Final = (
    "builderDataProduct",
    "builderDataCategory",
    "builderDataBlogPost",
    "builderDataBlogCategory",
    "builderDataPromotion",
    "builderDataSlug",
)

_BUILDER_EPOCH_KEY: Final = "builder-epoch"


@dataclass(frozen=True, slots=True)
class PurgeMatcher:
    """Where the purge looks for keys, and which of them it takes: every one under the prefix without `accepts`."""

    prefix: str
    accepts: Callable[[str], bool] | None = None


def _page_segment(path: str) -> str:
    """The first segment of the key a page is kept under: its path's word characters, cut to 16, `index` for none."""
    return re.sub(r"[^0-9A-Za-z_]", "", path)[:16] or "index"


def _segments_of(routes: Iterable[str]) -> frozenset[str]:
    """The key segments of pages, in every language's address."""
    return frozenset(_page_segment(path) for route in routes for path in with_locale_prefixes(route))


def _segment_of_key(key: str) -> str:
    parts = key.split(":")
    return parts[3].partition(".")[0] if len(parts) > 3 else ""


def builder_record_data_matchers(documents: Sequence[str]) -> list[PurgeMatcher]:
    """The record data to drop BEFORE the pages of `documents` are purged.

    Django names a page or template because a record it shows changed, so the data the page reads is as stale as the
    page: a render after a purge of the page alone would read the old list and store it again. A section group's menu
    links name records too; only the theme reads none.
    """
    reads_records = any(is_page_document(key) or parse_builder_document_key(key).kind == "group" for key in documents)
    return [PurgeMatcher(f"nitro:functions:{name}:") for name in _RECORD_DATA_FUNCTIONS] if reads_records else []


def _is_unkept(key: str) -> bool:
    """A template no link can name (a message, an address nobody serves): no cache holds its pages."""
    return builder_document_outlet(key) is not None and not builder_document_is_private(key)


def builder_document_matchers(documents: Sequence[str]) -> list[PurgeMatcher]:
    """The rendered pages that draw `documents`, and the chrome's menus when a section group changed.

    A template the page of every record draws purges them all: each key whose segment starts with that of the route the
    records are served under. A private page is in no cache; its template purges the editor's preview of it. It takes
    more, never less: a document no page draws alone (a section group, the theme) is drawn by every page, and of two
    long paths that share their first characters both go.
    """
    matchers = []
    if any(parse_builder_document_key(key).kind == "group" for key in documents):
        matchers.append(PurgeMatcher(_CHROME_KEY_PREFIX))

    kinds = [kind for key in documents if (kind := builder_document_record(key)) is not None]
    alone = [key for key in documents if builder_document_record(key) is None and not _is_unkept(key)]
    paths = [
        builder_document_outlet(key) if builder_document_is_private(key) else builder_document_path(key)
        for key in alone
    ]
    known_paths = [path for path in paths if path is not None]
    if len(known_paths) < len(paths):
        return [*matchers, PurgeMatcher(_PAGE_KEY_PREFIX)]

    segments = _segments_of(known_paths)
    record_prefixes = tuple(_segments_of(route for kind in kinds for route in RECORD_ROUTES[kind]))

    def draws_them(key: str) -> bool:
        segment = _segment_of_key(key)
        return segment in segments or segment.startswith(record_prefixes)

    if segments or record_prefixes:
        matchers.append(PurgeMatcher(_PAGE_KEY_PREFIX, draws_them))
    return matchers


# --- the store's builder epoch ---


def _builder_epoch_key(host: str) -> str:
    return f"{_BUILDER_EPOCH_KEY}:{tenant_host_of(host)}"


async def read_builder_epoch(host: str) -> str:
    """An opaque value a builder purge replaces, `""` before the first.

    Read from the shared storage on every call, never from a copy in memory: a process that has not seen the purge
    must still see it move.
    """
    return str(await cache_storage().get_item(_builder_epoch_key(host)) or "")


async def move_builder_epoch(host: str) -> None:
    """Give the store a new epoch.

    A builder purge writes it after it drops the store's record data and before it drops the pages: a render already
    in flight read the old records, sees the epoch move and is not stored; one that starts after reads the new ones.
    """
    await cache_storage().set_item(_builder_epoch_key(host), str(uuid.uuid4()))


async def _epoch_or_none(host: str) -> str | None:
    """The store's epoch, or `None` when the shared storage cannot be read, which never fails the request."""
    try:
        return await read_builder_epoch(host)
    except Exception as error:
        log.warn("builder-epoch", "builder epoch unreadable, the render goes on", host=host, error=str(error))
        return None


async def builder_epoch_of(ctx: RequestContext) -> str | None:
    """The epoch as this request STARTED, read once whoever asks first: the watch below and the keys of the reads."""
    reading: asyncio.Task[str | None] | None = getattr(ctx.state, "builder_epoch", None)
    if reading is None:
        reading = asyncio.create_task(_epoch_or_none(request_tenant_host(ctx)))
        ctx.state.builder_epoch = reading
    return await reading


async def watch_builder_epoch(ctx: RequestContext) -> Callable[[], Awaitable[bool]]:
    """Watch a store for a builder purge. The returned function says whether one landed since.

    A render that read records before the purge dropped them must not store its answer. A start that cannot be read is
    not tracked; an end that cannot be read counts as a purge, since one may have landed unseen.
    """
    started = await builder_epoch_of(ctx)
    host = request_tenant_host(ctx)

    async def has_moved() -> bool:
        return started is not None and await _epoch_or_none(host) != started

    return has_moved
