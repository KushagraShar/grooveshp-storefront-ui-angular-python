"""Keeps what visitors do in Vercel's runtime cache, for `demo_store/memory.py` in every copy of the shop.

A function of its own because containers have no access to that cache. It has no public address: `vercel.json` binds the
shop to it. What it keeps is sealed by the shop, and means nothing here.
"""

import json
import os
import threading
import time
from typing import Any, Final

from fastapi import FastAPI
from pydantic import BaseModel
from vercel.cache import RuntimeCache

KEPT_S: Final = 7 * 24 * 60 * 60
# The cache takes 2 MB; reads are counted by size, so it stays well below. What was written longest ago goes first.
MOST_CHARACTERS: Final = 400_000

app = FastAPI(openapi_url=None)
# A deployment starts with nothing: another one may shape its records differently.
cache = RuntimeCache(namespace=f"shop-{os.environ.get('VERCEL_DEPLOYMENT_ID', 'local')}", strict=True)
lock = threading.Lock()
# The changes as this function last saw them: `entries` has each record's change and the version that brought it.
held: dict[str, Any] = {"version": 0, "entries": {}}


class Changes(BaseModel):
    since: int
    changes: dict[str, str]


def _current() -> dict[str, Any]:
    global held
    if (cache.get("version") or 0) != held["version"]:
        held = cache.get("changes") or {"version": 0, "entries": {}}
    return held


@app.get("/changes")
def read(since: int = 0) -> dict[str, Any]:
    with lock:
        now = _current()
        newer = {name: entry[1] for name, entry in now["entries"].items() if entry[0] > since}
        return {"version": now["version"], "changes": newer}


@app.post("/changes")
def write(body: Changes) -> dict[str, int]:
    global held
    with lock:
        now = _current()
        before = now["version"]
        # By the clock, so that it also grows when the cache has forgotten everything.
        version = max(before + 1, int(time.time() * 1000))
        entries = {name: entry for name, entry in now["entries"].items() if name not in body.changes}
        entries |= {name: [version, change] for name, change in body.changes.items()}
        size = len(json.dumps(entries))
        while size > MOST_CHARACTERS and len(entries) > 1:
            oldest = next(iter(entries))
            size -= len(oldest) + len(entries.pop(oldest)[1])
        held = {"version": version, "entries": entries}
        cache.set("changes", held, {"ttl": KEPT_S})
        cache.set("version", version, {"ttl": KEPT_S})
        return {"before": before, "version": version}
