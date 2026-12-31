"""Who is asking, on the request's log event."""

from typing import Final

from starlette.responses import Response

from app.core.client_facts import client_facts
from app.core.context import RequestContext
from app.core.user_session import read_user_session

# Marks the cache warm-up after a deploy, so a query for slow pages can leave its requests out.
CACHE_WARM_HEADER: Final = "x-grooveshop-cache-warm"


async def user_log(ctx: RequestContext) -> Response | None:
    """The signed-in user's id. An image request carries the cookie too, but unsealing it there buys nothing."""
    if ctx.path.startswith("/_ipx"):
        return None
    session = await read_user_session(ctx)
    if user := session.get("user"):
        ctx.log.set(user={"id": user["id"]})
    return None


async def client_log(ctx: RequestContext) -> Response | None:
    """The coarse facts about the browser, the class the page is rendered for, and the one Cloudflare computed.

    Nothing without a User-Agent: that is a call of the SSR server's own, and it would be recorded as a desktop.
    """
    user_agent = ctx.header("user-agent")
    if not user_agent or ctx.is_ssr:
        return None
    edge_device_class = ctx.header("cf-device-type")
    ctx.log.set(
        client={
            **client_facts(user_agent, ctx.header("cf-ipcountry")),
            "deviceClass": ctx.device_class,
            "cacheWarm": ctx.header(CACHE_WARM_HEADER) == "1",
            # Never used to render; logged so that a change in Cloudflare's rules shows.
            **({"edgeDeviceClass": edge_device_class} if edge_device_class else {}),
        }
    )
    return None
