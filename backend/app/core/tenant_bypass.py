"""The paths the tenant middleware lets through without looking the store up. The one list everything consults.

A path belongs here when it needs no store to answer, or when infrastructure asks for it without a real Host: a missing
entry is a 404 "Store not found" for a legitimate request. Each has a route or a file behind it.

- Tenant-free: nothing on the path depends on a store, and nobody looks one up for it.
- Self-resolving: the middleware is skipped, and the path's own handler resolves the store (`request_tenant_result`).
"""

from typing import Final

from app.core.context import RequestContext

# Set on the gateway's own request for a page's `.md` twin, which does have a real Host.
MARKDOWN_INTERNAL_HEADER: Final = "x-md-negotiation-internal"

_TENANT_FREE_PREFIXES: Final = ("/_ipx", "/platform-favicon")
_TENANT_FREE_EXACT: Final = frozenset(
    {
        # The orchestrator's probes name the pod's address, never a store.
        "/api/_alive",
        "/_health",
        # The same build for every store.
        "/api/_build",
        # Django calls these server to server. The purge scopes by its payload's `host`; the catalogues are constants
        # of the build, the same for every store.
        "/api/admin/cache/purge",
        "/api/texts/catalogue",
        "/api/texts/validate",
        "/api/builder/catalogue",
    }
)
_SELF_RESOLVING_PREFIXES: Final = ("/favicon/",)
_SELF_RESOLVING_EXACT: Final = frozenset(
    {
        "/favicon.ico",
        "/favicon.png",
        "/logo.svg",
        "/robots.txt",
        "/manifest.webmanifest",
        "/llms.txt",
    }
)


def is_tenant_free_path(path: str) -> bool:
    """Whether nothing on `path` depends on a store: probes, images, the server-to-server endpoints."""
    return path.startswith(_TENANT_FREE_PREFIXES) or path in _TENANT_FREE_EXACT


def bypasses_tenant_middleware(ctx: RequestContext) -> bool:
    """Whether the tenant middleware skips this request.

    A crawler asks for a page's `.md` twin without a meaningful Host, so its handler resolves the store; the gateway's
    own request for one carries the visitor's Host and takes the ordinary way.
    """
    path = ctx.path
    if is_tenant_free_path(path) or path.startswith(_SELF_RESOLVING_PREFIXES) or path in _SELF_RESOLVING_EXACT:
        return True
    return ctx.method == "GET" and path.endswith(".md") and not ctx.header(MARKDOWN_INTERNAL_HEADER)
