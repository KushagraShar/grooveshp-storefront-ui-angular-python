"""The keys of cached routes, functions and pages, and which of them belong to a store."""

import base64
import hashlib
import re
from typing import Final

from app.core.context import RequestContext
from app.core.locale import request_locale
from app.core.tenant import tenant_config_epoch
from app.core.tenant_host import request_tenant_host
from app.shared.utils.fnv1a import fnv1a, to_base36

# Separates the store's host from the rest. Underscores are the one punctuation `escape_key` keeps, so the boundary
# survives into the stored key and a purge matches a host exactly; a hostname cannot contain one.
_TENANT_KEY_DELIMITER: Final = "__"
_NOT_WORD: Final = re.compile(r"[^0-9A-Za-z_]")


def escape_key(key: str) -> str:
    """A handler's key as it is stored: word characters only."""
    return _NOT_WORD.sub("", key)


def hashed_cache_key(raw: str) -> str:
    """`raw` with a hash of itself behind it, in word characters.

    `escape_key` deletes every dot, colon, hyphen, `=` and `&`: without the hash `my-store.gr` and `mystore.gr` would
    share every cached answer, and `ordering=-price` and `ordering=price` one entry.
    """
    return f"{raw}_{to_base36(fnv1a(raw, 0x811C9DC5))}{to_base36(fnv1a(raw, 0x9747B28C))}"


def tenant_cache_key(ctx: RequestContext, key: str) -> str:
    """`key` for this store and language: the prefix every cached route's key must have.

    The host keeps one store's data from another. The language does the same for languages: Django answers in the
    `X-Language` it is sent, so an entry filled by an English page must never serve a Greek one. The last part is the
    store's tenant-config epoch: a process that has not seen a purge yet fills the OLD epoch, which no other reads.
    """
    host = request_tenant_host(ctx)
    return hashed_cache_key(
        _TENANT_KEY_DELIMITER.join((host, request_locale(ctx), key, f"e{tenant_config_epoch(host)}"))
    )


def vary_hash(value: str) -> str:
    """What one `varies` header's value is in a page's key: ten characters of its SHA-256."""
    digest = base64.urlsafe_b64encode(hashlib.sha256(value.encode()).digest()).decode()
    return re.sub(r"[-_=]", "", digest)[:10]


def cache_key_belongs_to_host(key: str, host: str) -> bool:
    """Whether a stored key is an entry of `host`'s store. Each cache family carries the host in a shape of its own:

    - `nitro:handlers:<name>:<escaped tenant_cache_key>`: the host in word characters, then the delimiter;
    - `nitro:routes:_:<path>.<hash>:host.<vary_hash(host)>:...`: cached pages;
    - `nitro:functions:<name>:...:<host>:...`: the raw host as a segment of its own.
    """
    segments = key.removesuffix(".json").split(":")
    family = segments[1] if len(segments) > 1 else ""
    if family == "handlers":
        return len(segments) > 3 and segments[3].startswith(f"{escape_key(host)}{_TENANT_KEY_DELIMITER}")
    if family == "routes":
        return f"host.{vary_hash(host)}" in segments
    if family == "functions":
        return f":{host}:" in f":{':'.join(segments)}:"
    return False
