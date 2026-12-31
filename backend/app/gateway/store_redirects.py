"""A store's own redirects, consulted only where the store would answer 404, so one never hides a live page."""

import re
from typing import Final

from app.core.context import RequestContext
from app.core.log import log
from app.core.redirects import Redirect, find_redirect, is_store_path, read_redirect_epoch, read_redirect_map
from app.core.request_tenant import request_tenant_result
from app.core.tenant_bypass import is_tenant_free_path
from app.shared.i18n.tenant_locales import tenant_allowed_locales

# Without a header the edge keeps a 301 for two hours and a browser for as long as it likes.
REDIRECT_CACHE_CONTROL: Final = "private, max-age=3600"

# The app's own addresses, which no old link or previous site names.
_OWN_PATHS: Final = re.compile(r"^/(?:api/|_ipx/|__)")


async def store_redirect(ctx: RequestContext) -> Redirect | None:
    """Where the store sends the address that is not found, or `None`: the page stays not found."""
    if ctx.method not in ("GET", "HEAD") or _OWN_PATHS.match(ctx.path) or is_tenant_free_path(ctx.path):
        return None
    # A path that passes without a store resolved (a `.md` address, an old favicon) still belongs to one.
    tenant = ctx.tenant or (await request_tenant_result(ctx)).config
    if not tenant:
        return None
    try:
        host = ctx.tenant_host
        redirects = await read_redirect_map(host, await read_redirect_epoch(host))
    except Exception as error:
        message = "the redirects of the store could not be read, the page stays not found"
        log.warn("redirects", message, error=str(error))
        return None
    # The address as it was asked for, still encoded: a decoded `?` in it would read as a query.
    found = find_redirect(redirects, ctx.url, tenant_allowed_locales(tenant))
    return found if found and is_store_path(found.location) else None
