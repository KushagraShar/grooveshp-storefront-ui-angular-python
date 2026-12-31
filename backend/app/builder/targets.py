"""What the links of a page and of the menus may lead to in the store's current release."""

import asyncio
from collections.abc import Iterable, Sequence
from typing import Any, TypedDict

from app.builder.data_loaders import data_cache_key, read_link_slugs
from app.builder.data_queries import id_chunks, joined_ids
from app.builder.document_purge import builder_epoch_of
from app.builder.links import LinkRef, LinkTargets
from app.core.backend_fetch import backend_fetch_for
from app.core.cached_route import cached_function
from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.tenant_host import request_tenant_host
from app.core.tenant_setting import published_content_locales_for_host
from app.schemas.django import BuilderPublishedIndexResponse
from app.settings import get_settings
from app.shared.constants.builder import DATA_CACHE_SECONDS, LINK_SLUG_KINDS, LINK_TARGETS_MAX_IDS
from app.shared.utils.gated_routes import blocked_feature_paths


class PublishedTargets(TypedDict):
    pages: list[str]
    contentPages: list[str]


async def read_published_summary(tenant_host: str, locale: str) -> dict[str, Any]:
    """The current release in outline: its section groups, its theme and the pages it holds."""
    url = f"{get_settings().api_base_url}/builder/published"
    answer = await backend_fetch_for(tenant_host, locale)(url, query={"locale": locale})
    summary: dict[str, Any] = parse_data_as(answer, BuilderPublishedIndexResponse)
    return summary


async def published_targets(tenant_host: str, summary: dict[str, Any]) -> LinkTargets:
    """The pages of `summary` and the store's published texts, which a link may name.

    A list that cannot be read is an error, never an empty answer: that would hide the wrong links, and be cached.
    """
    content_pages = await published_content_locales_for_host(tenant_host)
    if content_pages is None:
        raise HttpError(502, status_text="The published content pages could not be read")
    return LinkTargets(
        pages=frozenset(page["key"] for page in summary["pages"]), content_pages=frozenset(content_pages)
    )


@cached_function(
    "builderDataTargets",
    DATA_CACHE_SECONDS,
    lambda tenant_host, locale: data_cache_key(tenant_host, locale, "targets"),
    swr=False,
)
async def _read_published_targets(tenant_host: str, locale: str) -> PublishedTargets:
    """The published pages and texts as lists a cache can hold.

    Kept briefly, under the name Django's purge sweeps, so a link to a page that was just unpublished leads nowhere
    for a minute at most.
    """
    targets = await published_targets(tenant_host, await read_published_summary(tenant_host, locale))
    return {"pages": sorted(targets.pages), "contentPages": sorted(targets.content_pages)}


async def _link_slugs(
    tenant_host: str, locale: str, builder_epoch: str, refs: Iterable[LinkRef]
) -> dict[str, dict[int, str]]:
    """The slugs of the records `refs` name by id. A record Django does not know is simply absent.

    One call to Django for every kind together, and one more for each further `LINK_TARGETS_MAX_IDS` ids of a kind.
    """
    wanted: dict[str, set[int]] = {kind: set() for kind in LINK_SLUG_KINDS}
    for ref in refs:
        if ref["kind"] in wanted:
            wanted[ref["kind"]].add(ref["id"])
    chunks = {kind: id_chunks(ids, LINK_TARGETS_MAX_IDS) for kind, ids in wanted.items()}
    queries = [
        {kind: joined_ids(parts[call]) for kind, parts in chunks.items() if call < len(parts)}
        for call in range(max(map(len, chunks.values())))
    ]
    answers = await asyncio.gather(*(read_link_slugs(tenant_host, locale, builder_epoch, query) for query in queries))
    return {
        kind: {int(record_id): slug for answer in answers for record_id, slug in (answer.get(kind) or {}).items()}
        for kind in LINK_SLUG_KINDS
    }


async def read_link_targets(ctx: RequestContext, refs: Sequence[LinkRef]) -> LinkTargets:
    """Everything `resolve_links` needs for `refs`, and nothing more.

    Each read is cached apart from the page document, so a record renamed after the page was cached is linked at its
    new slug within a minute. A read that fails fails the page, which is then not cached, instead of answering links
    that hide what is merely unreadable.
    """
    tenant_host, locale = request_tenant_host(ctx), request_locale(ctx)
    published: PublishedTargets = {"pages": [], "contentPages": []}
    if any(ref["kind"] in ("page", "contentPage") for ref in refs):
        published = await _read_published_targets(tenant_host, locale)
    return LinkTargets(
        slugs=await _link_slugs(tenant_host, locale, await builder_epoch_of(ctx) or "", refs),
        pages=frozenset(published["pages"]),
        content_pages=frozenset(published["contentPages"]),
        blocked=blocked_feature_paths(ctx.tenant),
    )
