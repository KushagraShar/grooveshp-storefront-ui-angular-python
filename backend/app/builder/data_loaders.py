"""The reads behind a page's data: Django's own list endpoints, each answer cached for a minute.

The cache names are a contract with Django's purge: the app that owns the data names its read there. The age is short
because the entries hold prices, and a read that fails is not kept.
"""

import asyncio
from collections.abc import Awaitable, Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Final

import orjson

from app.builder.data import QueryAnswer
from app.builder.data_queries import LIST_QUERIES, DjangoQuery, id_queries, media_queries, promotion_limit
from app.core.backend_fetch import backend_fetch_for
from app.core.cache_key import hashed_cache_key
from app.core.cached_route import cached_function
from app.core.parser import parse_data_as
from app.core.tenant import tenant_config_epoch
from app.schemas.django import (
    ApiV1BuilderLinkTargetsRetrieveResponse,
    ApiV1BuilderMediaResolveRetrieveResponse,
    ApiV1BuilderMediaStaffResolveRetrieveResponse,
    ApiV1BuilderPreviewMediaRetrieveResponse,
    ListBlogCategoryResponse,
    ListBlogPostResponse,
    ListProductCategoryResponse,
    ListProductResponse,
    ListPublicPromotionsResponse,
)
from app.settings import get_settings
from app.shared.constants.builder import DATA_CACHE_SECONDS, DATA_MAX_QUERY_LIMIT

type Record = dict[str, Any]
type CachedRead = Callable[[str, str, str, DjangoQuery], Awaitable[Any]]
"""`(tenant host, locale, builder epoch, query)`: a cached function has no request, so all of it keys the entry."""


@dataclass(frozen=True, slots=True, kw_only=True)
class ReadOptions:
    """How a preview reads a page's data; the published page uses the defaults."""

    # Keep a node the page would leave out for lack of data, so the merchant sees why it is empty.
    keep_hidden: bool = False
    # The editor's preview alone: any asset of the library may be read, never from or into a cache.
    staff_headers: Mapping[str, str] | None = None
    # A share link alone: the assets the link's documents use may be read, uncached.
    share_token: str | None = None


@dataclass(frozen=True, slots=True)
class DataReader:
    """The store, the language and the builder epoch a page's data is read for."""

    tenant_host: str
    locale: str
    # As the request started: it keys every read, so none joins one begun before a purge.
    builder_epoch: str
    options: ReadOptions

    def read(self, cached_read: CachedRead, query: DjangoQuery) -> Awaitable[Any]:
        return cached_read(self.tenant_host, self.locale, self.builder_epoch, query)

    async def media(self, query: DjangoQuery) -> list[Record]:
        """The assets a page may show. What only a preview may see is never cached: under the public entry's name it
        would hand an unpublished image to the next visitor, and a revoked link must stop answering.
        """
        options, localized = self.options, {**query, "locale": self.locale}
        builder_url = f"{get_settings().api_base_url}/builder"
        if options.staff_headers:
            client = backend_fetch_for(self.tenant_host, self.locale, options.staff_headers)
            answer = await client(f"{builder_url}/media/staff-resolve", query=localized)
            results = parse_data_as(answer, ApiV1BuilderMediaStaffResolveRetrieveResponse)["results"]
        elif options.share_token:
            client = backend_fetch_for(self.tenant_host, self.locale)
            answer = await client(f"{builder_url}/preview-media/{options.share_token}", query=localized)
            results = parse_data_as(answer, ApiV1BuilderPreviewMediaRetrieveResponse)["results"]
        else:
            results = (await self.read(_read_media, query))["results"]
        return list(results)


def data_cache_key(tenant_host: str, locale: str, asked: str) -> str:
    """The key of a cached read: the store, the language, the store's tenant-config epoch and what was asked.

    The store is a `:` segment of its own, by which a purge of the store finds the entry; the epoch lets a feature
    switch or a release orphan every entry of the store at once.
    """
    return hashed_cache_key(f"{tenant_host}:{locale}:e{tenant_config_epoch(tenant_host)}:{asked}")


def _record_cache_key(tenant_host: str, locale: str, builder_epoch: str, query: DjangoQuery) -> str:
    """The key of a read of RECORDS, which a builder purge drops: with the builder epoch the reading request began in.

    Callers of one key share a call in flight: without the epoch a render that starts after a purge could join a read
    begun before it, and store a page of the old records.
    """
    asked = orjson.dumps(sorted(query.items())).decode()
    return data_cache_key(tenant_host, locale, f"b{builder_epoch}:{asked}")


def _cached_read(name: str, path: str, model: Any, *, locale_key: str | None = "languageCode") -> CachedRead:
    """One read of a Django endpoint, cached under what it asked. `locale_key` names the language in the query."""

    @cached_function(name, DATA_CACHE_SECONDS, _record_cache_key, swr=False)
    async def read(tenant_host: str, locale: str, _builder_epoch: str, query: DjangoQuery) -> Any:
        asked = {**query, locale_key: locale} if locale_key else query
        answer = await backend_fetch_for(tenant_host, locale)(f"{get_settings().api_base_url}{path}", query=asked)
        return parse_data_as(answer, model)

    return read


_read_products = _cached_read("builderDataProduct", "/product", ListProductResponse)
_read_blog_posts = _cached_read("builderDataBlogPost", "/blog/post", ListBlogPostResponse)
_read_categories = _cached_read("builderDataCategory", "/product/category", ListProductCategoryResponse)
_read_blog_categories = _cached_read("builderDataBlogCategory", "/blog/category", ListBlogCategoryResponse)
_read_promotions = _cached_read("builderDataPromotion", "/promotion", ListPublicPromotionsResponse)
# Django serves only the assets a release uses here.
_read_media = _cached_read(
    "builderDataMedia", "/builder/media/resolve", ApiV1BuilderMediaResolveRetrieveResponse, locale_key="locale"
)
# The slugs of the records a page links to: they do not vary by language, so the call carries none.
read_link_slugs = _cached_read(
    "builderDataSlug", "/builder/link-targets", ApiV1BuilderLinkTargetsRetrieveResponse, locale_key=None
)

_LIST_READS: Final[dict[str, CachedRead]] = {
    "product": _read_products,
    "blogPost": _read_blog_posts,
    "category": _read_categories,
    "blogCategory": _read_blog_categories,
}


async def load_records(reader: DataReader, kind: str, ids: Iterable[int]) -> list[Record]:
    """The records of a kind the store serves among `ids`, in no particular order: one it does not serve is absent."""
    if kind == "promotion":
        # The endpoint lists every public offer and takes no ids: an ended or unlisted one is not among them.
        wanted = frozenset(ids)
        return [offer for offer in await reader.read(_read_promotions, {}) if offer["id"] in wanted]
    if kind == "media":
        assets = await asyncio.gather(*map(reader.media, media_queries(ids)))
        return [asset for page in assets for asset in page]
    pages = await asyncio.gather(*(reader.read(_LIST_READS[kind], query) for query in id_queries(ids)))
    return [record for page in pages for record in page["results"]]


async def load_list(reader: DataReader, source: str, descriptor: Any) -> QueryAnswer:
    """What a descriptor lists now, in the order Django answers it, and how many match in all."""
    if source == "promotion":
        offers = await reader.read(_read_promotions, {})
        return QueryAnswer(offers[: promotion_limit(descriptor)], len(offers))
    query = LIST_QUERIES[source](descriptor)
    page = await reader.read(_LIST_READS[source], query)
    if source == "category" and query.get("isRoot") and page["count"] == 1 and page["results"]:
        # A catalogue hung under ONE root offers no choice at its top level: a single tile that only opens the tree.
        # Its children are what the merchant means by "shop by category"; with two or more, the roots are the choice.
        inside = {"parent": page["results"][0]["id"], "pageSize": query.get("pageSize", DATA_MAX_QUERY_LIMIT)}
        children = await reader.read(_read_categories, inside)
        page = children if children["results"] else page
    return QueryAnswer(page["results"], page["count"])
