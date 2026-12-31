"""Keeps what the ORIGINAL answers for the documents that search engines, feed readers and agents read.

They are finished by modules of the original's build (sitemap, llms.txt, robots), so they cannot be had from its
sources alone, like the files of `golden.mjs`: the original runs, in front of a mock Django that this script starts and
whose answers it keeps. `backend/tests/content/test_golden_seo.py` holds the Python port to the same documents, made
from the same answers.

Run it again with the backend's Python, once the original is started as `tools/mock-django/README.md` says, with the
port of this mock in its environment:

    backend/.venv/Scripts/python tools/export-catalogues/capture_documents.py <address of the original> [mock's port]

It writes `backend/tests/content/golden/seo_documents.json`.
"""

import copy
import json
import sys
import threading
import time
from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode

import httpx
import uvicorn

TOOLS = Path(__file__).resolve().parents[1]
GOLDEN = TOOLS.parent / "backend/tests/content/golden/seo_documents.json"

sys.path.insert(0, str(TOOLS / "mock-django"))
from mock_django import clock  # noqa: E402

# The news sitemap holds the articles of the last two days, so the mock's posts must be of today.
clock.NOW = datetime.now(clock.ATHENS).replace(microsecond=0) - timedelta(hours=20)

from mock_django.domain.builder import Builder  # noqa: E402
from mock_django.main import create_app  # noqa: E402

type Json = dict[str, Any]

PLATFORM, SHOP, MAGAZINE = "localhost", "shop.localhost", "magazine.localhost"
DOCUMENTS = [
    "/sitemap.xml",
    "/news-sitemap.xml",
    "/robots.txt",
    "/rss.xml",
    "/blog/rss.xml",
    "/en/rss.xml",
    "/en/blog/rss.xml",
    "/manifest.webmanifest",
    "/.well-known/agent-skills/index.json",
    "/.well-known/agent-skills/catalog-search/skill",
    "/.well-known/api-catalog",
    "/.well-known/oauth-protected-resource",
    "/llms.txt",
]
HEADERS = ("content-type", "cache-control", "cloudflare-cdn-cache-control", "cache-tag", "retry-after")


def add_stores(mock: Any) -> None:
    """Two stores beside the platform's own: a shop in one language, and a magazine without a catalogue."""

    def add(host: str, *, features: Json, preferences: Json | None = None, **store: Any) -> None:
        row = copy.deepcopy(mock.store.tenants[PLATFORM])
        row.update(primaryDomain=host, isPlatformStorefront=False, **store)
        row["features"].update(features)
        row["preferences"].update(preferences or {})
        mock.store.tenants[host] = row
        mock.builders[row["schemaName"]] = Builder()

    add(
        SHOP,
        schemaName="shop",
        storeName="Ένα & Σία <demo> - shop",
        availableLocales=["el"],
        logoLightUrl="https://assets.shop.test/logo.png",
        faviconUrl="https://assets.shop.test/fav.webp",
        assetsDomain="assets.shop.test",
        features={"loyalty": False, "wholesale": False, "giftCards": False, "promotions": False},
    )
    add(
        MAGAZINE,
        schemaName="magazine",
        storeName="Magazine",
        assetsDomain="cdn.magazine.test",
        features={"catalogue": False, "cart": False},
        preferences={"newsSitemap": True},
    )


def request_key(path: str, query: str) -> str:
    """What was asked for, whatever the order of the query, and without the time of the news sitemap's window."""
    asked = sorted((name, value) for name, value in parse_qsl(query) if name != "publishedAfter")
    return f"{path.removeprefix('/api/v1')}?{urlencode(asked)}"


def recording(app: Callable, answers: Json) -> Callable:
    """`app`, with each of its JSON answers kept in `answers`."""

    async def recorded(scope: Json, receive: Callable, send: Callable) -> None:
        body = bytearray()

        async def keep(message: Json) -> None:
            body.extend(message.get("body", b""))
            await send(message)

        await app(scope, receive, keep)
        if scope["type"] == "http" and scope["path"].startswith("/api/v1/"):
            key, answer = request_key(scope["path"], scope["query_string"].decode()), json.loads(bytes(body))
            # Kept without the store and the language it was asked for: the mock's stores share their records.
            if answers.setdefault(key, answer) != answer:
                raise ValueError(f"Two answers for {key}")

    return recorded


def main(original: str, port: int) -> None:
    app, answers = create_app(), {}
    add_stores(app.state.mock)
    server = uvicorn.Server(uvicorn.Config(recording(app, answers), port=port, log_level="warning"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.1)

    documents: Json = {}
    with httpx.Client(base_url=original, timeout=60) as client:
        for host in (PLATFORM, SHOP, MAGAZINE):
            for path in DOCUMENTS:
                response = client.get(path, headers={"host": host})
                kept = {name: response.headers[name] for name in HEADERS if name in response.headers}
                body = response.text if response.is_success else None
                documents[f"{host}{path}"] = {"status": response.status_code, "headers": kept, "body": body}
    server.should_exit = True

    GOLDEN.write_text(json.dumps({"answers": answers, "documents": documents}, ensure_ascii=False), "utf-8")
    print(f"{GOLDEN.name}: {len(documents)} documents from {len(answers)} answers")


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 8911)
