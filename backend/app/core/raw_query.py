"""The request's query as it was written, for cache keys: a key is made before the query is validated."""

import json

from app.core.context import RequestContext


def raw_param(ctx: RequestContext, name: str) -> str:
    """One parameter as text (a repeated one joined by commas); empty when it was not sent."""
    value = ctx.query.get(name, "")
    return ",".join(value) if isinstance(value, list) else value


def query_json(ctx: RequestContext) -> str:
    """The whole query, in the order the caller wrote it."""
    return json.dumps(ctx.query, ensure_ascii=False, separators=(",", ":"))


def canonical_query(ctx: RequestContext) -> str:
    """The query with empties dropped, names and repeated values sorted; `default` for none.

    Two addresses that differ only in the order of their parameters are one cache entry.
    """
    pairs = sorted(
        f"{name}={','.join(sorted(value)) if isinstance(value, list) else value}"
        for name, value in ctx.query.items()
        if value != ""
    )
    return "&".join(pairs) or "default"
