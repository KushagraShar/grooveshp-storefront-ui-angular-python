"""The store the request is for, on `ctx.tenant`."""

from starlette.responses import Response

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.request_tenant import request_tenant_result
from app.core.tenant_bypass import bypasses_tenant_middleware


async def tenant(ctx: RequestContext) -> Response | None:
    """Resolve the store, or end the request: 404 for a host that is no store, 503 while Django cannot say.

    A 503 is retried by the client, where a 404 would tell it that a live shop is gone.
    """
    if bypasses_tenant_middleware(ctx):
        return None
    result = await request_tenant_result(ctx)
    if result.type == "error_5xx":
        raise HttpError(503, status_text="Service Unavailable")
    if result.config is None:
        raise HttpError(404, status_text="Store not found")
    ctx.tenant = result.config
    ctx.log.set(tenantSchema=result.config["schemaName"], tenantName=result.config["name"])
    return None
