"""The store's description, by language."""

from collections.abc import Mapping
from typing import Any


def localized_store_description(tenant: Mapping[str, Any], locale: str) -> str:
    """`storeDescription` is the default locale's text; a locale without one of its own gets it too."""
    return (tenant.get("storeDescriptionI18n") or {}).get(locale) or tenant["storeDescription"]
