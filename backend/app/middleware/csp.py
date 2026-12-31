"""The Content-Security-Policy and the framing of every answer.

A page rendered for one visitor carries a nonce and `'strict-dynamic'`; one replayed from the cache cannot, since the
nonce would be reused for the whole life of the entry. Framing is decided per request, outside the page cache, so a
cached page never carries one request's: any HTTPS site may frame a share preview (`X-Frame-Options` cannot say that,
so none is sent), the store's own pages the editor's preview for a live staff session, and nobody anything else.
"""

from typing import Any

from starlette.responses import Response

from app.builder.session import builder_framing
from app.core.context import RequestContext
from app.core.csp import generate_csp_nonce
from app.settings import get_settings
from app.shared.constants.prerender import is_cached_ssr_route
from app.shared.utils.csp import CspOptions, build_csp_directives


async def csp(ctx: RequestContext) -> Response | None:
    frame_ancestors = await builder_framing(ctx)
    if frame_ancestors != "https":
        ctx.response_headers["X-Frame-Options"] = "SAMEORIGIN" if frame_ancestors == "self" else "DENY"
    # JSON and images need no policy.
    if ctx.path.startswith(("/api/", "/_ipx/")):
        return None

    settings = get_settings()
    if not settings.dev and not is_cached_ssr_route(ctx.path):
        ctx.state.csp_nonce = generate_csp_nonce()
    store: dict[str, Any] = ctx.tenant or {}
    directives = build_csp_directives(
        CspOptions(
            frame_ancestors=frame_ancestors,
            dev=settings.dev,
            nonce=getattr(ctx.state, "csp_nonce", None),
            media_stream_origin=settings.public_media_stream_origin,
            static_origin=settings.public_static_origin,
            maps_tile_json_url=settings.public_maps_tile_json_url,
            django_host_name=settings.public_django_host_name or ctx.host or "localhost",
            # The store's own hosts and ids only: a shared id would mix the ad accounts of two merchants.
            tenant_api_domain=store.get("apiDomain"),
            tenant_assets_domain=store.get("assetsDomain"),
            tenant_static_domain=store.get("staticDomain"),
            meta_pixel_id=store.get("metaPixelId"),
            tiktok_pixel_id=store.get("tiktokPixelId"),
            openai_pixel_id=store.get("openaiPixelId"),
            clarity_project_id=store.get("clarityProjectId"),
            tenant_sources=store.get("allowedCspSources") or (),
            # The platform's flag: the policy widens only when the script can load.
            google_gsi_enabled=settings.public_google_gsi_enable,
        )
    )
    ctx.response_headers["Content-Security-Policy"] = "; ".join(directives)
    return None
