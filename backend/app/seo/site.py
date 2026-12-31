"""The address, name and description a store's documents carry."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from app.core.context import RequestContext
from app.core.locale import request_locale
from app.settings import get_settings
from app.shared.utils.store_description import localized_store_description
from app.shared.utils.store_site_name import store_site_name


@dataclass(frozen=True, slots=True)
class Site:
    # The origin, without a closing slash.
    url: str
    name: str
    description: str


def store_origin(ctx: RequestContext) -> str:
    """The store's own origin: its primary domain, whichever of its hosts was asked."""
    domain = (ctx.tenant or {}).get("primaryDomain") or ctx.host
    return f"https://{domain}" if domain else get_settings().public_base_url


def site_of(ctx: RequestContext, tenant: Mapping[str, Any] | None) -> Site:
    """The store's site in the language of the request, or the platform's where the host names no store."""
    settings = get_settings()
    if not tenant or not tenant.get("primaryDomain"):
        return Site(settings.site_url.rstrip("/"), settings.site_name, settings.site_description)
    description = localized_store_description(tenant, request_locale(ctx))
    return Site(
        url=f"https://{tenant['primaryDomain']}",
        name=store_site_name(tenant),
        description=description or settings.site_description,
    )
