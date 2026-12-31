"""What visitors do, known to every copy of the shop.

Vercel runs as many copies as it finds useful, and a visitor's next call may reach another one. Before a call that is
about a visitor the changes of the others are read, and afterwards its own are handed on, one entry for each record
that is new, different or gone. `memory/main.py` keeps them.
"""

import base64
import hmac
import logging
import pickle
from collections.abc import Callable
from dataclasses import dataclass
from operator import attrgetter
from typing import Any, Final

import httpx
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from mock_django.state import State

ANSWER_WITHIN_S: Final = 3
SEAL_BYTES: Final = 32
VISITOR: Final = {b"authorization", b"x-cart-id", b"x-session-token"}
# Reads that are a visitor's own without one of these headers: a new cart, an order by its uuid.
PERSONAL: Final = ("/api/v1/cart", "/api/v1/order", "/_allauth")

log = logging.getLogger("uvicorn.error")


@dataclass
class Part:
    """One collection that visitors change: how to read it as key and record, and how to take over a record."""

    read: Callable[[], dict[Any, Any]]
    put: Callable[[Any, Any], None]
    drop: Callable[[Any], object]
    # Whether merely reading may change it.
    lively: bool = False


def _records(owner: Any, name: str, lively: bool = False) -> Part:
    """A dictionary of records."""
    records = attrgetter(name)
    return Part(
        read=lambda: dict(records(owner)),
        put=lambda key, value: records(owner).__setitem__(key, value),
        drop=lambda key: records(owner).pop(key, None),
        lively=lively,
    )


def _rows(owner: Any, name: str) -> Part:
    """A list of rows. Those of two users may have the same id."""

    def key(row: dict[str, Any]) -> tuple[Any, Any]:
        return row["id"], row.get("user")

    def put(wanted: Any, value: Any) -> None:
        rows = getattr(owner, name)
        place = next((place for place, row in enumerate(rows) if key(row) == wanted), None)
        if place is None:
            rows.append(value)
        else:
            rows[place] = value

    def drop(wanted: Any) -> None:
        rows = getattr(owner, name)
        rows[:] = [row for row in rows if key(row) != wanted]

    return Part(read=lambda: {key(row): row for row in getattr(owner, name)}, put=put, drop=drop)


def _members(owner: Any, name: str) -> Part:
    """A set."""
    return Part(
        read=lambda: dict.fromkeys(getattr(owner, name), True),
        put=lambda key, _value: getattr(owner, name).add(key),
        drop=lambda key: getattr(owner, name).discard(key),
    )


def _parts(state: State) -> dict[str, Part]:
    people, identity, messages, catalogue = state.people, state.identity, state.messages, state.catalogue
    loyalty, carts, orders, blog = state.loyalty, state.carts, state.orders, state.blog

    def count_goods(number: int, counts: tuple[int, int]) -> None:
        catalogue.products[number].stock, catalogue.products[number].likes = counts

    return {
        "users": _records(people, "users"),
        "addresses": _rows(people, "addresses"),
        "business": _records(people, "business"),
        "exports": _rows(people, "exports"),
        "accounts": _records(identity, "accounts"),
        "sessions": _records(identity, "sessions", lively=True),
        "subscriptions": _rows(messages, "subscriptions"),
        "notifications": _rows(messages, "notifications"),
        "chosenEmail": _records(messages, "chosen_email"),
        "devices": _rows(messages, "devices"),
        "goods": Part(
            read=lambda: {number: (goods.stock, goods.likes) for number, goods in catalogue.products.items()},
            put=count_goods,
            drop=lambda _number: None,
        ),
        "reviews": _rows(catalogue, "reviews"),
        "favourites": _rows(catalogue, "favourites"),
        "alerts": _rows(catalogue, "alerts"),
        "points": _rows(loyalty, "transactions"),
        "streaks": _records(loyalty, "streaks"),
        "giftCards": _rows(loyalty, "gift_cards"),
        "purchases": _records(loyalty, "purchases"),
        "carts": _records(carts, "carts", lively=True),
        "buyers": _members(carts, "buyers"),
        "orders": _records(orders, "orders"),
        "orderWithdrawals": _rows(orders, "withdrawals"),
        "comments": _rows(blog, "comments"),
        "postLikes": Part(
            read=lambda: {number: post["likes"] for number, post in blog.posts.items()},
            put=lambda number, likes: blog.posts[number].update(likes=likes),
            drop=lambda _number: None,
        ),
        "likedPosts": _members(blog, "liked_posts"),
        "likedComments": _members(blog, "liked_comments"),
    }


type Entry = tuple[str, Any]


class SharedMemory:
    def __init__(self, app: ASGIApp, state: State, address: str, secret: bytes) -> None:
        self.app = app
        self.parts = _parts(state)
        self.secret = secret
        self.client = httpx.AsyncClient(base_url=address, timeout=ANSWER_WITHIN_S)
        # The last change that is taken over from the others, and every record as they know it.
        self.version = 0
        self.known = self._entries(self.parts)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not self._is_personal(scope):
            await self.app(scope, receive, send)
            return
        await self._take_over()

        async def answer(message: Message) -> None:
            if message["type"] == "http.response.start":
                await self._hand_on(only_lively=scope["method"] == "GET")
            await send(message)

        await self.app(scope, receive, answer)

    @staticmethod
    def _is_personal(scope: Scope) -> bool:
        if scope["method"] not in ("GET", "HEAD") or scope["path"].startswith(PERSONAL):
            return True
        return any(name in VISITOR for name, _value in scope["headers"])

    # The others' changes

    async def _take_over(self) -> None:
        try:
            answer = (await self.client.get("changes", params={"since": self.version})).raise_for_status().json()
        except (httpx.HTTPError, ValueError) as error:
            log.warning("shared memory not read: %r", error)
            return
        for name, sealed in answer["changes"].items():
            self._apply(name, sealed)
        self.version = answer["version"]

    def _apply(self, name: str, sealed: str) -> None:
        content = self._open(sealed)
        part = self.parts.get(name.partition(":")[0])
        if content is None or part is None:
            log.warning("shared memory: %s is not ours", name)
            return
        key, record = content
        if record is None:
            part.drop(key)
            self.known.pop(name, None)
        else:
            part.put(key, record)
            self.known[name] = pickle.dumps((key, record))

    # Its own

    async def _hand_on(self, only_lively: bool) -> None:
        parts = {name: part for name, part in self.parts.items() if part.lively or not only_lively}
        entries = self._entries(parts)
        gone = [name for name in self.known if name.partition(":")[0] in parts and name not in entries]
        changed = {name: content for name, content in entries.items() if self.known.get(name) != content}
        if not changed and not gone:
            return
        sealed = {name: self._seal(content) for name, content in changed.items()}
        for name in gone:
            sealed[name] = self._seal(pickle.dumps((pickle.loads(self.known.pop(name))[0], None)))
        self.known.update(changed)
        try:
            body = {"since": self.version, "changes": sealed}
            answer = (await self.client.post("changes", json=body)).raise_for_status().json()
        except (httpx.HTTPError, ValueError) as error:
            log.warning("shared memory not written: %r", error)
            return
        if answer["before"] == self.version:
            self.version = answer["version"]

    @staticmethod
    def _entries(parts: dict[str, Part]) -> dict[str, bytes]:
        return {
            f"{name}:{key!r}": pickle.dumps((key, record))
            for name, part in parts.items()
            for key, record in part.read().items()
        }

    # Only what a copy of this shop has written is read: a pickle of a stranger could run anything.

    def _seal(self, content: bytes) -> str:
        return base64.b64encode(hmac.digest(self.secret, content, "sha256") + content).decode()

    def _open(self, sealed: str) -> Entry | None:
        raw = base64.b64decode(sealed)
        seal, content = raw[:SEAL_BYTES], raw[SEAL_BYTES:]
        if not hmac.compare_digest(seal, hmac.digest(self.secret, content, "sha256")):
            return None
        return pickle.loads(content)
