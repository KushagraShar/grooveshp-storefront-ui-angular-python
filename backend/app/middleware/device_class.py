"""The device class the page is rendered for, and cached for: its markup differs by it.

From the User-Agent alone, never from a header a visitor could send to poison the cache.
"""

from starlette.responses import Response

from app.core.context import RequestContext
from app.shared.utils.device_class import device_class_from_user_agent


async def device_class(ctx: RequestContext) -> Response | None:
    ctx.device_class = device_class_from_user_agent(ctx.headers.get("user-agent", ""))
    return None
