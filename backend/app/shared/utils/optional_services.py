"""The consent-gated services a store has provisioned, by name.

The one answer to "does this store use anything optional": a store with none sets no optional
cookie and loads no third-party script, so there is nothing to ask. Google's one tag serves GA4 and
Ads and loads once EITHER ``analytics_storage`` or ``ad_storage`` is granted, so both list both.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class OptionalService:
    name: str
    loaded_by: tuple[str, ...]


# Service name, the tenant field that provisions it, the consent categories that load it.
_SERVICES: tuple[tuple[str, str, tuple[str, ...]], ...] = (
    ("Google Analytics", "gaTrackingId", ("analytics_storage", "ad_storage")),
    ("Google Ads", "googleAdsConversionId", ("analytics_storage", "ad_storage")),
    ("Meta", "metaPixelId", ("ad_storage",)),
    ("TikTok", "tiktokPixelId", ("ad_storage",)),
    ("OpenAI", "openaiPixelId", ("ad_storage",)),
    ("Microsoft Clarity", "clarityProjectId", ("analytics_storage",)),
)


def optional_service_table(tenant: Mapping[str, Any] | None) -> list[OptionalService]:
    if not tenant:
        return []
    return [OptionalService(name, loaded_by) for name, field, loaded_by in _SERVICES if tenant.get(field)]


def optional_service_names(tenant: Mapping[str, Any] | None) -> list[str]:
    return [service.name for service in optional_service_table(tenant)]
