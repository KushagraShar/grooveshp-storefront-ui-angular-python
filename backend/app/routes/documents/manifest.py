"""`/manifest.webmanifest`: what the store installs as.

The tenant middleware lets the path through: a browser asks for it on its own, sometimes without a real Host. A host
that names no store gets the platform's manifest, never an error.
"""

import re
from collections.abc import Mapping
from typing import Any, Final

import orjson
from fastapi import APIRouter
from starlette.responses import Response

from app.builder.store_theme import request_store_theme
from app.core.context import Ctx
from app.core.request_tenant import request_tenant_result
from app.core.tenant import is_platform_tenant_config
from app.seo.site import site_of
from app.settings import get_settings
from app.shared.theme.compile import theme_color_of
from app.shared.theme.constants import PLATFORM_THEME_COLOR
from app.shared.utils.icon_type import icon_mime_type

router = APIRouter()

_SHORT_NAME_LENGTH: Final = 12
_NAME_SEPARATOR: Final = re.compile(r"[-–—|·]")


def _platform_icon(name: str, size: int, purpose: str) -> dict[str, str]:
    source = f"/platform-favicon/android-icon-{name}.png"
    return {"src": source, "sizes": f"{size}x{size}", "type": "image/png", "purpose": purpose}


_PLATFORM_ICONS: Final = [
    _platform_icon("192x192", 192, "any"),
    _platform_icon("512x512", 512, "any"),
    # The artwork at 80% on a white canvas, so the shape a phone cuts icons to takes none of it.
    _platform_icon("maskable-512x512", 512, "maskable"),
]


def _icons(tenant: Mapping[str, Any] | None) -> list[dict[str, str]]:
    """The store's favicon, the platform's set on the platform's own storefront, else none.

    The favicon states no `sizes`: it is whatever file the merchant gave, and Chrome refuses an icon whose stated size
    is not its real one.
    """
    favicon = tenant.get("faviconUrl") if tenant else None
    if favicon:
        icon_type = icon_mime_type(favicon)
        return [{"src": favicon, "purpose": "any", **({"type": icon_type} if icon_type else {})}]
    return _PLATFORM_ICONS if is_platform_tenant_config(tenant) else []


@router.get("/manifest.webmanifest")
async def manifest(ctx: Ctx) -> Response:
    tenant = (await request_tenant_result(ctx)).config
    store: Mapping[str, Any] = tenant or {}
    site = site_of(ctx, tenant)
    name = store.get("storeName") or site.name or get_settings().public_app_title or "GrooveShop"
    document = {
        "name": name,
        "short_name": _NAME_SEPARATOR.split(name, maxsplit=1)[0].strip()[:_SHORT_NAME_LENGTH] or name,
        "description": store.get("storeDescription") or site.description,
        "start_url": "/",
        "scope": "/",
        "display": "standalone",
        "background_color": "#ffffff",
        "theme_color": theme_color_of(await request_store_theme(ctx)) if tenant else PLATFORM_THEME_COLOR,
        "lang": store.get("defaultLocale") or get_settings().site_default_locale,
        "dir": "ltr",
        "categories": ["shopping", "lifestyle"],
        "icons": _icons(tenant),
    }
    return Response(
        orjson.dumps(document),
        media_type="application/manifest+json",
        headers={"cache-control": "public, max-age=0, must-revalidate"},
    )
