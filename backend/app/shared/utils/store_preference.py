"""The store's own switches that Django does not refuse anything on: what the storefront draws and publishes."""

from collections.abc import Mapping
from typing import Any


def store_preference_on(tenant: Mapping[str, Any] | None, name: str) -> bool:
    """Whether a preference is on, by `preferences` of the resolve payload. Without a store none is."""
    return bool(tenant and tenant["preferences"].get(name))
