"""The discovery surfaces for agents: `/llms.txt` and a page's `.md` twin.

Only the platform storefront serves them; every other store answers 404 and advertises them nowhere.
"""

import re
from collections.abc import Mapping
from typing import Any, Final

# An address that names a file (`/feed.xml`) and no page. A version (`/v1.2`) is a page.
_FILE_NAME: Final = re.compile(r"\.[a-z][a-z\d]*$", re.IGNORECASE)


def is_ai_surface_path(path: str) -> bool:
    return path == "/llms.txt" or (path.endswith(".md") and not path.startswith("/api/"))


def serves_ai_surfaces(tenant: Mapping[str, Any] | None) -> bool:
    """Whether the store serves the surfaces: its row flag, never its hostname."""
    return tenant is not None and tenant.get("isPlatformStorefront") is True


def markdown_twin(tenant: Mapping[str, Any] | None, path: str) -> str | None:
    """The address of the page's `.md` twin, or `None` where the store or the page has none."""
    if not serves_ai_surfaces(tenant) or path.startswith("/_") or _FILE_NAME.search(path):
        return None
    return f"{path.rstrip('/') or '/index'}.md"
