"""Budgets per visitor and store: at most so many requests in each fixed window."""

import time
from dataclasses import dataclass

from app.core.client_identity import visitor_ip
from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.storage import cache_storage
from app.core.tenant_host import request_tenant_host


@dataclass(frozen=True, slots=True)
class RateLimit:
    """`name` names the counter, so two limited endpoints never share a budget."""

    name: str
    window_seconds: int
    max_requests: int


async def enforce_rate_limit(ctx: RequestContext, limit: RateLimit) -> None:
    """Count one request against the visitor's budget; a 429 once it is spent.

    The counter stores the number of the window it counts and starts again in a later one: a count kept alive by a TTL
    refreshed on every hit never ends a window under steady traffic. It is read, then written, so requests that arrive
    together can each pass at the edge of a budget: it blunts a flood, it is not an exact quota.
    """
    window = int(time.time() // limit.window_seconds)
    storage = cache_storage()
    key = f"rate:{limit.name}:{request_tenant_host(ctx)}:{visitor_ip(ctx) or 'unknown'}"
    counted = await storage.get_item(key)
    count = counted["count"] + 1 if isinstance(counted, dict) and counted.get("window") == window else 1
    if count > limit.max_requests:
        raise HttpError(429, status_text="Too Many Requests")
    await storage.set_item(key, {"window": window, "count": count}, ttl=limit.window_seconds)
