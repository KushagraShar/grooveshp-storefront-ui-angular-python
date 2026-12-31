"""The one rule for "is this store feature on": Django's effective state in `TenantConfig.features`.

The storefront reads that answer and nothing else. A store with no resolved tenant has none of them.
"""

import re
from collections.abc import Mapping
from typing import Any


def store_feature_on(tenant: Mapping[str, Any] | None, name: str) -> bool:
    return bool(((tenant or {}).get("features") or {}).get(name, False))


def django_feature_name(name: str) -> str:
    """Django's (snake_case) name of a store feature, as the builder catalogue states it."""
    return re.sub(r"[A-Z]", lambda match: f"_{match.group().lower()}", name)
