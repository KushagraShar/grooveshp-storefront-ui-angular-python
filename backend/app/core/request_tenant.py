"""The store a request is for, looked up ONCE per request."""

import asyncio

from app.core.context import RequestContext
from app.core.tenant import TenantResult, get_tenant_config


async def request_tenant_result(ctx: RequestContext) -> TenantResult:
    """The first caller starts the lookup and every other one waits for it, a not-found and a failure included.

    Nothing carries over to the next request: a store created a moment ago resolves on the very next one.
    """
    if ctx.tenant is not None:
        return TenantResult("ok", ctx.tenant)
    lookup: asyncio.Task[TenantResult] | None = getattr(ctx.state, "tenant_lookup", None)
    if lookup is None:
        lookup = asyncio.create_task(get_tenant_config(ctx.tenant_host))
        ctx.state.tenant_lookup = lookup
    return await lookup
