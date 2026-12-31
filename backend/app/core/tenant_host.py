"""The store a request names, as Django stores it: a bare, lower-case hostname."""

import re
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.core.context import RequestContext

_PORT_RE = re.compile(r":\d+$")


def tenant_host_of(host: str) -> str:
    """A Host as the store it names: lower case and without a port, since `TenantDomain` is matched exactly."""
    return _PORT_RE.sub("", host.lower())


def request_tenant_host(ctx: "RequestContext") -> str:
    """The store a request is for: what every cache key, rate limit and `X-Forwarded-Host` is made of."""
    return ctx.tenant_host
