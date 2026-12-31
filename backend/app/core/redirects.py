"""A store's own redirects (Django's `redirects` app): where an old address leads now.

The rules are Django's too (`src/redirects/paths.py`): it stores the old addresses by them and checks loops with them.
"""

import re
import unicodedata
import uuid
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Final, Literal
from urllib.parse import unquote_to_bytes

from app.core.backend_fetch import backend_fetch_for
from app.core.cache_key import hashed_cache_key
from app.core.cached_route import cached_function
from app.core.parser import parse_data_as
from app.core.storage import cache_storage
from app.schemas.django import ApiV1RedirectsRetrieveResponse
from app.settings import get_settings
from app.shared.i18n.locale_from_path import localized_path
from app.shared.i18n.locales import DEFAULT_LOCALE, SUPPORTED_LOCALES

# The active redirects by the old path, as `normalise_redirect_path` reads it: `{to, permanent}` each.
type RedirectMap = Mapping[str, Mapping[str, Any]]

_PREFIXED_LOCALES: Final = tuple(locale for locale in SUPPORTED_LOCALES if locale != DEFAULT_LOCALE)
_MAP_FUNCTION: Final = "redirectMap"


@dataclass(frozen=True, slots=True)
class Redirect:
    location: str
    status: Literal[301, 302]


def normalise_redirect_path(raw: str) -> str | None:
    """The form an address is looked up in: decoded, lower case, NFC, without a query or a closing slash.

    `None` for what is no path.
    """
    path = re.split(r"[?#]", raw, maxsplit=1)[0]
    if not path.startswith("/") or re.search(r"%(?![0-9A-Fa-f]{2})", path):
        return None
    try:
        decoded = unquote_to_bytes(path).decode()
    except UnicodeDecodeError:
        return None
    if any(unicodedata.category(character) == "Cc" for character in decoded):
        return None
    return unicodedata.normalize("NFC", decoded.lower()).rstrip("/") or "/"


def _split_prefix(path: str) -> tuple[str | None, str]:
    """A normalised path as its language prefix, if it has one, and the rest."""
    for locale in _PREFIXED_LOCALES:
        prefix = localized_path(locale, "/")
        if path == prefix or path.startswith(f"{prefix}/"):
            return locale, path[len(prefix) :] or "/"
    return None, path


def _in_locale(locale: str, target: str) -> str:
    """`target` in the language of `locale`; one that names a language keeps it."""
    path = re.split(r"[?#]", target, maxsplit=1)[0]
    if _split_prefix(normalise_redirect_path(path) or "/")[0]:
        return target
    return f"{localized_path(locale, path)}{target[len(path) :]}"


def _with_query(target: str, query: str) -> str:
    """`target` with the request's query joined after its own."""
    if not query:
        return target
    reference, hash_sign, fragment = target.partition("#")
    return f"{reference}{'&' if '?' in reference else '?'}{query}{hash_sign}{fragment}"


def find_redirect(redirects: RedirectMap, asked: str, served_locales: Sequence[str]) -> Redirect | None:
    """Where the store's redirects send `asked` (a path with its query), or `None`.

    An old address without a language prefix also answers under each prefix: in a language the store serves the target
    gets that prefix, in one it does not the target stays as it is, since the store has no page there.
    """
    path = normalise_redirect_path(asked)
    if path is None:
        return None
    entry = redirects.get(path)
    if entry is not None:
        target = entry["to"]
    else:
        locale, rest = _split_prefix(path)
        if locale is None or _split_prefix(rest)[0]:
            return None
        entry = redirects.get(rest)
        if entry is None:
            return None
        target = _in_locale(locale, entry["to"]) if locale in served_locales else entry["to"]
    query = asked.partition("#")[0].partition("?")[2]
    return Redirect(_with_query(target, query), 301 if entry["permanent"] else 302)


def is_store_path(location: str) -> bool:
    """Whether `location` stays on the store. Django refuses anything else; this is the second lock."""
    return location.startswith("/") and not location.startswith("//") and "\\" not in location


def redirect_epoch_key(host: str) -> str:
    return f"redirect-epoch:{host}"


async def read_redirect_epoch(host: str) -> str:
    """An opaque value an edit's purge replaces, empty before the first."""
    return str(await cache_storage().get_item(redirect_epoch_key(host)) or "")


async def move_redirect_epoch(host: str, patterns: Sequence[str]) -> None:
    """Give the store a new epoch when a purge names its redirect map.

    The epoch is part of the map's key, so a read that began before the edit stores its old answer where nothing reads
    it again, instead of after the purge that should have dropped it.
    """
    if any(f"nitro:functions:{_MAP_FUNCTION}" in pattern for pattern in patterns):
        await cache_storage().set_item(redirect_epoch_key(host), str(uuid.uuid4()))


# Django names this function in the purge it sends after an edit (`src/redirects/cache_surfaces.py`): renamed, an edit
# would reach visitors only when the entry expires. A stale map is served while it is read again.
@cached_function(_MAP_FUNCTION, 60 * 5, lambda host, epoch: hashed_cache_key(f"{host}:{epoch}:redirects"))
async def read_redirect_map(tenant_host: str, _epoch: str) -> dict[str, dict[str, Any]]:
    """The store's redirects. `_epoch` is only a key: a map read under another epoch is not this one."""
    answer = await backend_fetch_for(tenant_host)(f"{get_settings().api_base_url}/redirects")
    return parse_data_as(answer, ApiV1RedirectsRetrieveResponse)
