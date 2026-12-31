"""Runs the reads of a page's data and applies them: what the page's components receive."""

import asyncio
from collections.abc import Awaitable
from dataclasses import dataclass
from typing import Any

from app.builder.actions import action_available, without_refused_actions
from app.builder.data import (
    DATA_RECORD_KINDS,
    FAILED,
    DataPlan,
    DataResolution,
    Failed,
    QueryAnswer,
    QueryDemand,
    apply_data,
    data_sites,
    plan_data,
)
from app.builder.data_loaders import DataReader, ReadOptions, load_list, load_records
from app.builder.definitions import builder_blocks
from app.builder.document import FeatureOn
from app.builder.document_purge import builder_epoch_of
from app.builder.nodes import Document
from app.core.context import RequestContext
from app.core.locale import request_locale
from app.core.log import log
from app.core.store_feature import event_store_feature
from app.core.tenant_host import request_tenant_host
from app.shared.constants.builder import DATA_FEATURES, DATA_MAX_QUERIES_PER_DOCUMENT


@dataclass(slots=True)
class _PageReads:
    """The reads of one page. One that fails is logged and answered `failed`, never taken for "nothing to show"."""

    reader: DataReader
    feature_on: FeatureOn
    # That a read failed. A list left out because the page has too many is not a failure of the moment.
    read_failed: bool = False

    async def _settled[T](self, read: Awaitable[T], **what: Any) -> T | Failed:
        try:
            return await read
        except Exception as error:
            self.read_failed = True
            log.warn("builder-data", "read failed", **what, status=getattr(error, "status", None))
            return FAILED

    def _is_served(self, kind: str) -> bool:
        """Whether the store serves a kind at all: Django refuses one whose feature is off, so it is not asked."""
        feature = DATA_FEATURES[kind]
        return feature is None or self.feature_on(feature)

    async def records(self, kind: str, ids: list[int]) -> dict[int, Any] | Failed:
        if not ids or not self._is_served(kind):
            return {}
        found = await self._settled(load_records(self.reader, kind, ids), kind=kind, ids=len(ids))
        return found if found == FAILED else {record["id"]: record for record in found}

    async def list_of(self, demand: QueryDemand) -> QueryAnswer | Failed:
        if not self._is_served(demand.source):
            return QueryAnswer([], 0)
        return await self._settled(load_list(self.reader, demand.source, demand.descriptor), source=demand.source)


async def read_data(reads: _PageReads, plan: DataPlan) -> DataResolution:
    """Every kind's ids and each distinct list, all at the same time.

    A document may read only so many lists. Django holds one to it on save, but a stored one is never trusted: the
    rest are not read, and say so.
    """
    demands = list(plan.queries.values())
    if len(demands) > DATA_MAX_QUERIES_PER_DOCUMENT:
        message = "too many lists, the rest are not read"
        log.warn("builder-data", message, lists=len(demands), max=DATA_MAX_QUERIES_PER_DOCUMENT)
    read, unread = demands[:DATA_MAX_QUERIES_PER_DOCUMENT], demands[DATA_MAX_QUERIES_PER_DOCUMENT:]
    records, lists = await asyncio.gather(
        asyncio.gather(*(reads.records(kind, plan.ids[kind]) for kind in DATA_RECORD_KINDS)),
        asyncio.gather(*map(reads.list_of, read)),
    )
    return DataResolution(
        records=dict(zip(DATA_RECORD_KINDS, records, strict=True)),
        queries={
            **{demand.key: answer for demand, answer in zip(read, lists, strict=True)},
            **{demand.key: FAILED for demand in unread},
        },
    )


async def resolve_builder_data(ctx: RequestContext, stored: Document, options: ReadOptions) -> tuple[Document, bool]:
    """A document with its data settings read and applied, and whether a read failed.

    The published page, the editor's preview and a share link all go through this one function, so a preview draws what
    a release will. A document without data settings costs a walk and nothing else.
    """

    def feature_on(feature: str) -> bool:
        return event_store_feature(ctx, feature)

    registry = builder_blocks()
    document = without_refused_actions(stored, registry, lambda kind: action_available(kind, feature_on))
    sites = data_sites(document, registry)
    if not sites:
        return document, False
    epoch = await builder_epoch_of(ctx) or ""
    reads = _PageReads(DataReader(request_tenant_host(ctx), request_locale(ctx), epoch, options), feature_on)
    resolution = await read_data(reads, plan_data(sites))
    applied, _ = apply_data(document, registry, resolution, keep_hidden=options.keep_hidden)
    return applied, reads.read_failed
