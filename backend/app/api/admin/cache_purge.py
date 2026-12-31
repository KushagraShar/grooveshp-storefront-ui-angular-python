"""The cache purge Django's cache management calls after a change to what a store shows."""

import re
import time
from itertools import batched
from typing import Any, Final

from fastapi import APIRouter

from app.builder.document_purge import (
    PurgeMatcher,
    builder_document_matchers,
    builder_record_data_matchers,
    move_builder_epoch,
)
from app.core.cache_key import cache_key_belongs_to_host
from app.core.context import Ctx
from app.core.exceptions import HttpError
from app.core.internal_auth import require_internal_token
from app.core.log import log
from app.core.redirects import move_redirect_epoch
from app.core.storage import CACHE_KEY_BATCH, cache_storage, normalize_key
from app.core.tenant import invalidate_tenant_configs
from app.core.tenant_host import tenant_host_of
from app.core.validation import request_validation_error, validated_body
from app.schemas.body.cache_purge import CachePurgeBody

router = APIRouter()

_TAG: Final = "cache-purge"
_MOUNT_PREFIX: Final = "cache:"
# Never purged, whatever a pattern says.
_PROTECTED_FRAGMENTS: Final = ("session:", "throttle:", "rate-limit:", "health:", "circuit_breaker:", "bull:")


def _matcher_of(pattern: str) -> PurgeMatcher:
    """A trailing `*` is a prefix, one in the middle a pattern over the keys under what comes before it."""
    pattern = pattern.removeprefix(_MOUNT_PREFIX)
    prefix, star, rest = pattern.partition("*")
    if not star or not rest:
        return PurgeMatcher(prefix)
    whole = re.compile(".*".join(re.escape(part) for part in pattern.split("*")))
    return PurgeMatcher(prefix, lambda key: whole.fullmatch(key) is not None)


class _Purge:
    """One purge: what it met so far, over all of its phases."""

    def __init__(self, host: str | None, *, dry_run: bool) -> None:
        self._host = host
        self._dry_run = dry_run
        self._visited: set[str] = set()
        self.matched = 0
        self.deleted = 0
        self.blocked = 0
        self.skipped_foreign_tenant = 0

    async def drop(self, matchers: list[PurgeMatcher]) -> None:
        """Drop every key a matcher takes, off ONE listing: a listing walks the whole keyspace.

        Each phase lists again, so the pages are listed after the builder epoch moved. A listing that fails fails the
        purge, or Django would read one that removed nothing as done.
        """
        if not matchers:
            return
        try:
            keys = await cache_storage().get_keys()
        except Exception as error:
            raise HttpError(503, status_text="The cache could not be listed") from error
        doomed = [key for matcher in matchers for key in self._claimed_by(matcher, keys)]
        self.matched += len(doomed)
        if self._dry_run:
            return
        for batch in batched(doomed, CACHE_KEY_BATCH):
            try:
                self.deleted += await cache_storage().remove_items(batch)
            except Exception as error:
                log.warn(_TAG, "remove_items failed", keys=len(batch), first=batch[0], error=str(error))

    def _claimed_by(self, matcher: PurgeMatcher, keys: list[str]) -> list[str]:
        # A prefix ends where a segment does: `nitro:handlers:Product` is not `nitro:handlers:ProductList`'s.
        base = normalize_key(matcher.prefix)
        claimed = []
        for key in keys:
            if key in self._visited or (base and not key.startswith(f"{base}:")):
                continue
            if matcher.accepts is not None and not matcher.accepts(key):
                continue
            # Only now is the key seen: a pattern that rejects one must not hide it from the next.
            self._visited.add(key)
            if self._host and not cache_key_belongs_to_host(key, self._host):
                self.skipped_foreign_tenant += 1
            elif any(fragment in key for fragment in _PROTECTED_FRAGMENTS):
                self.blocked += 1
            else:
                claimed.append(key)
        return claimed


@router.post("/api/admin/cache/purge")
async def purge_cache(ctx: Ctx) -> Any:
    """Answers `{matched, deleted, blocked, dryRun}`, once everything is gone.

    In this order, each finished before the next: the store's config and redirects move to a new epoch before what is
    made of them goes, so a read in flight cannot put the old ones back; the record data goes BEFORE the pages that
    read it, so a render after this purge cannot store the old data again; and between the two the builder epoch
    moves, so a render in flight, which read the old data, does not store its page either.
    """
    require_internal_token(ctx, _TAG)
    body = await validated_body(ctx, CachePurgeBody)
    patterns, documents, dry_run = body["patterns"], body["builderDocuments"], body["dryRun"]
    if not patterns and not documents:
        raise _refusal("A purge names patterns or builder documents")
    if documents and "host" not in body:
        # Without the store there is no epoch to move, and the pages of every store would go unprotected.
        raise _refusal("Builder documents are purged for one store host", "host")

    started = time.perf_counter()
    host = tenant_host_of(body["host"]) if "host" in body else None
    purge = _Purge(host, dry_run=dry_run)
    if not dry_run and body["tenantConfig"]:
        await invalidate_tenant_configs(host)
    if not dry_run and host:
        await move_redirect_epoch(host, patterns)
    await purge.drop([*map(_matcher_of, patterns), *builder_record_data_matchers(documents)])
    if not dry_run and host and documents:
        await move_builder_epoch(host)
    await purge.drop(builder_document_matchers(documents) if documents else [])

    answer = {"matched": purge.matched, "deleted": purge.deleted, "blocked": purge.blocked, "dryRun": dry_run}
    log.info(
        _TAG,
        "Completed",
        patterns=patterns,
        builderDocuments=documents,
        host=host,
        **answer,
        skippedForeignTenant=purge.skipped_foreign_tenant,
        durationMs=round((time.perf_counter() - started) * 1000),
    )
    return answer


def _refusal(message: str, *path: str) -> HttpError:
    return request_validation_error([{"code": "custom", "path": list(path), "message": message}])
