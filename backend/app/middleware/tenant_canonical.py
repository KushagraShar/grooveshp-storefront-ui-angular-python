"""Every other domain of a store leads to its primary one, so no page is served twice.

Only GET and HEAD, since a redirect drops a body, and never `/api`, which the app calls on its own origin.
"""

from starlette.responses import Response

from app.core.context import RequestContext
from app.settings import get_settings


async def tenant_canonical(ctx: RequestContext) -> Response | None:
    primary = ctx.tenant.get("primaryDomain") if ctx.tenant else None
    if not primary or ctx.method not in ("GET", "HEAD") or ctx.path.startswith("/api/"):
        return None
    # As it was sent, but for the port: a case variant names the same store, and must land on the one spelling before
    # anything is rendered or cached under it.
    host, _, port = ctx.host.partition(":")
    if host == primary:
        return None
    if get_settings().dev:
        # A developer's machine has no https, and its port stays. Browsers would remember a 301.
        return ctx.redirect(f"http://{primary}{port and f':{port}'}{ctx.url}", 302)
    return ctx.redirect(f"https://{primary}{ctx.url}", 301)
