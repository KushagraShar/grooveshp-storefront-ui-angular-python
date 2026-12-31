"""The id of the build being served, which every cached page belongs to.

A cached page names the scripts and styles of the build that rendered it, and those files are gone with the next one.
Keyed by build id, a deploy reads and writes a cache of its own and the old one expires unread.
"""

import hashlib
import uuid
from functools import lru_cache

from app.settings import get_settings


@lru_cache
def build_id() -> str:
    """`BUILD_ID`, else a uuid of the frontend's built documents: every process of one deploy finds the same one."""
    settings = get_settings()
    if settings.build_id:
        return settings.build_id
    digest = hashlib.sha256()
    for name in ("browser/index.csr.html", "browser/index.html", "server/index.server.html", "server/server.mjs"):
        document = settings.frontend_dist / name
        if document.is_file():
            digest.update(document.read_bytes())
    return str(uuid.UUID(bytes=digest.digest()[:16], version=4))
