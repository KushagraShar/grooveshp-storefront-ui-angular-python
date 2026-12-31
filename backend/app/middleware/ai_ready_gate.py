"""The surfaces for agents (`/llms.txt`, a page's `.md` twin) are the platform's own storefront's alone.

Every other store answers 404 and advertises them nowhere. A page's twin that the gateway asks for itself, for a client
that negotiated markdown, is the store's own and stays open on every store.
"""

from starlette.responses import Response

from app.builder.ai_surfaces import is_ai_surface_path, serves_ai_surfaces
from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.request_tenant import request_tenant_result
from app.core.tenant_bypass import MARKDOWN_INTERNAL_HEADER


async def ai_ready_gate(ctx: RequestContext) -> Response | None:
    if ctx.method != "GET" or not is_ai_surface_path(ctx.path) or ctx.header(MARKDOWN_INTERNAL_HEADER):
        return None
    result = await request_tenant_result(ctx)
    if result.type != "ok" or not serves_ai_surfaces(result.config):
        raise HttpError(404, status_text="Not Found")
    return None
