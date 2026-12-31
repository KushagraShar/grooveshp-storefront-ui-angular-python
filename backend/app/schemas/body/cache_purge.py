"""What Django asks the cache purge for."""

from typing import Annotated

from pydantic import Field

from app.schemas.base import MISSING, Opt, WireModel

_AT_ONCE = 64


class CachePurgeBody(WireModel):
    # Globs over the cache's keys, with or without the `cache:` mount before them.
    patterns: Annotated[list[Annotated[str, Field(min_length=1)]], Field(max_length=_AT_ONCE, default_factory=list)]
    # The page builder documents that changed (`template:home`, `page:summer-sale`, `group:header`, `theme`). Which
    # keys draw them is the storefront's to know.
    builderDocuments: Annotated[
        list[Annotated[str, Field(min_length=1, max_length=100)]], Field(max_length=_AT_ONCE, default_factory=list)
    ]
    dryRun: bool = False
    # The store whose keys may go, so one merchant's purge never evicts another's. Without one, a platform-wide purge.
    host: Opt[Annotated[str, Field(min_length=1)]] = MISSING
    # The purge follows a change to the store's settings or features. Only then does its cache epoch move, which
    # orphans EVERYTHING cached for it; an ordinary purge (a product edit, a nightly task) must never do that.
    tenantConfig: bool = False
