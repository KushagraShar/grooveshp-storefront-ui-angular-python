"""The icons a store picks in the page builder (`/api/icons/<collection>.json?icons=a,b`).

The app brings the ones it draws itself. Any other is read from the collections in `app/data/icons`, or, of a
collection that is not there, from Iconify's public API: asked by this server, since a page's policy lets the browser
connect to no such host.
"""

import hashlib
import re
from functools import cache
from pathlib import Path
from typing import Any, Final

import orjson
from fastapi import APIRouter

from app.core.backend_fetch import with_query
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.exceptions import HttpError
from app.core.http_clients import http_clients

router = APIRouter()

_DIRECTORY: Final = Path(__file__).resolve().parent.parent / "data" / "icons"
_LOCAL: Final = frozenset(file.stem for file in _DIRECTORY.glob("*.json"))
_ICONIFY_API: Final = "https://api.iconify.design"
_COLLECTION_NAME: Final = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
_ICON_NAMES: Final = re.compile(r"[a-z0-9,-]*")
# What holds for every icon of a collection that does not say otherwise.
_DEFAULTS: Final = ("left", "top", "width", "height", "lastModified")


@cache
def _collection(name: str) -> dict[str, Any]:
    collection: dict[str, Any] = orjson.loads((_DIRECTORY / f"{name}.json").read_bytes())
    return collection


def icons_of(collection: dict[str, Any], names: list[str]) -> dict[str, Any]:
    """The part of a collection that draws `names`: their icons, and for an alias the ones it leads to."""
    icons: dict[str, Any] = {}
    aliases: dict[str, Any] = {}
    waiting = list(names)
    while waiting:
        name = waiting.pop()
        if name in collection["icons"]:
            icons[name] = collection["icons"][name]
        elif name not in aliases and (alias := collection.get("aliases", {}).get(name)):
            aliases[name] = alias
            waiting.append(alias["parent"])
    defaults: dict[str, Any] = {key: collection[key] for key in _DEFAULTS if key in collection}
    return {"prefix": collection["prefix"], "icons": icons, **({"aliases": aliases} if aliases else {}), **defaults}


async def _from_iconify(name: str, names: str) -> Any:
    response = await http_clients().others.get(with_query(f"{_ICONIFY_API}/{name}.json", {"icons": names}))
    if response.status_code == 404:
        raise HttpError(404, status_text="Not Found")
    if response.is_error:
        raise HttpError(500, status_text="Failed to fetch fallback icon")
    return response.json()


def _asked(ctx: RequestContext) -> tuple[str, str]:
    icons = ctx.query.get("icons", "")
    return ctx.path_params["collection"], icons if isinstance(icons, str) else ",".join(icons)


def _cache_key(ctx: RequestContext) -> str:
    name, names = _asked(ctx)
    return f"{name}_{hashlib.sha256(names.encode()).hexdigest()}"


@router.get("/api/icons/{collection}.json")
@cached_route(name="icon", max_age=60 * 60 * 24 * 7, key=_cache_key)
async def get_icons(ctx: Ctx) -> Any:
    name, names = _asked(ctx)
    if not _COLLECTION_NAME.fullmatch(name) or not _ICON_NAMES.fullmatch(names) or not names:
        raise HttpError(400, status_text="Invalid icon request")
    if name in _LOCAL:
        return icons_of(_collection(name), names.split(","))
    return await _from_iconify(name, names)
