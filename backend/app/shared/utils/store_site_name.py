"""The name a store's site goes by."""

from collections.abc import Mapping
from typing import Any


def store_site_name(tenant: Mapping[str, Any]) -> str:
    return tenant["storeName"] or tenant["name"]
