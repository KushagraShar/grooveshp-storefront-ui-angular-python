"""What crawlers, feed readers and agents get, held to a running original (`golden/seo_documents.json`).

Three stores: the platform's own, a shop in one language with an asset host of its own, and a magazine without a
catalogue. Django gives the answers it gave the original, so a document that differs was made differently.
"""

import re
from typing import Any
from urllib.parse import urlencode

import httpx
import pytest

from app.settings import Settings
from tests.commerce.shop import Sent, Shop
from tests.content.golden import golden

GOLDEN = golden("seo_documents")
DOCUMENTS = GOLDEN["documents"]
# The mock Django of `capture_documents.py`.
MOCK = "http://127.0.0.1:8911"


def django(sent: Sent) -> Any:
    query = sorted((name, value) for name, value in sent.query.items() if name != "publishedAfter")
    return GOLDEN["answers"][f"{sent.path}?{urlencode(query)}"]


def settled(address: str, body: str) -> str:
    """The document without the time it was made at, and without what ours leaves out on purpose."""
    if address.endswith("rss.xml"):
        channel, item, items = body.partition("<item>")
        return re.sub(r"<(lastBuildDate|pubDate)>.*?</\1>", "", channel) + item + items
    if address.endswith("/sitemap.xml"):
        # The credit of the original's module goes. An entry's alternates are a set, written in either order.
        body = re.sub(r"<!-- XML Sitemap.*?-->\n?", "", body, flags=re.DOTALL).strip()
        return re.sub(r"(?: *<xhtml:link .*\n)+", lambda run: "".join(sorted(run[0].splitlines(True))), body)
    return body


@pytest.fixture(autouse=True)
def environment(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    """Where the original was told that its pictures and its Django are."""
    pictures = f"{MOCK}/media_stream-image"
    for name, value in {
        "media_stream_path": pictures,
        "public_media_stream_path": pictures,
        "public_django_url": MOCK,
    }.items():
        monkeypatch.setattr(settings, name, value)


@pytest.mark.parametrize("address", DOCUMENTS)
async def test_documents(shop: Shop, address: str) -> None:
    host, slash, path = address.partition("/")
    expected = DOCUMENTS[address]
    shop.django.store = GOLDEN["answers"][f"/tenant/resolve?domain={host}"]
    shop.django.reply(django)

    response = await shop.get(f"{slash}{path}", headers={"host": host})

    assert response.status_code == expected["status"]
    assert {name: response.headers.get(name) for name in expected["headers"]} == expected["headers"]
    if expected["body"] is not None:
        assert settled(address, response.text) == settled(address, expected["body"])


def test_every_kind_of_document_is_there() -> None:
    served = {
        address.partition("/")[2] for address, document in DOCUMENTS.items() if document["status"] == httpx.codes.OK
    }
    assert {"sitemap.xml", "news-sitemap.xml", "robots.txt", "rss.xml", "blog/rss.xml", "llms.txt"} <= served
