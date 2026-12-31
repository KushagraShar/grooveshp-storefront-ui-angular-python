"""A store for one test: Django behind it is `Django`, its visitor `Shop`."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any
from urllib.parse import parse_qs

import httpx
import orjson

from app.core.sealed_cookie import seal
from app.settings import get_settings
from app.shared.cookie_control import COOKIE_CONTROL
from tests.commerce.samples import OTHER_UUID, Json

API = "http://backend.test/api/v1"
HOST = "shop.test"


@dataclass(frozen=True)
class Sent:
    """One call this server made to Django."""

    method: str
    path: str
    query: dict[str, str]
    headers: httpx.Headers
    content: bytes

    @property
    def body(self) -> Any:
        return orjson.loads(self.content) if self.content else None


type Answer = httpx.Response | Json | list[Any] | None
type Reply = Answer | Callable[[Sent], Answer]


class Django:
    """Answers every call with the last reply given, and remembers the calls."""

    def __init__(self) -> None:
        self.requests: list[Sent] = []
        self.store: Json = {}
        self._reply: Reply = httpx.Response(500, json={"detail": "This test gave Django no answer"})

    def reply(self, reply: Reply, status: int | None = None) -> None:
        self._reply = httpx.Response(status, json=reply) if status is not None else reply

    @property
    def last(self) -> Sent:
        return self.requests[-1]

    @property
    def paths(self) -> list[str]:
        return [request.path for request in self.requests]

    def answer(self, request: httpx.Request) -> httpx.Response:
        path = str(request.url.copy_with(query=None)).removeprefix(API)
        if path == "/tenant/resolve":
            return httpx.Response(200, json=self.store)
        sent = Sent(
            request.method,
            path,
            {name: ",".join(values) for name, values in parse_qs(request.url.query.decode(), True).items()},
            request.headers,
            request.content,
        )
        self.requests.append(sent)
        answer = self._reply(sent) if callable(self._reply) else self._reply
        if isinstance(answer, httpx.Response):
            # A response can be read once, and a test may ask twice.
            return httpx.Response(answer.status_code, headers=answer.headers, content=answer.content)
        return httpx.Response(204) if answer is None else httpx.Response(200, json=answer)


class Shop:
    """The visitor's side: requests to this server, and what it logged of them."""

    def __init__(self, client: httpx.AsyncClient, django: Django, lines: list[Json]) -> None:
        self._client = client
        self.django = django
        self.log = lines
        self._cookies: dict[str, str] = {}

    # --- the store ---

    def configure(self, **tenant: Any) -> None:
        self.django.store.update(tenant)

    def switch_off(self, *features: str) -> None:
        for name in features:
            self.django.store["features"][name] = False

    # --- the visitor ---

    def keep(self, name: str, value: str) -> None:
        """A cookie the browser sends, as it is written."""
        self._cookies[name] = value

    def keep_cart(self, uuid: str) -> None:
        self.keep("cart-id", uuid)

    def answer_the_banner(self, enabled: str = "n~ad_storage", *, services: str = "Meta") -> None:
        """The visitor's decision on the cookies: the categories they allowed, for the services the banner named."""
        self.keep(COOKIE_CONTROL.consent_cookie, COOKIE_CONTROL.all_ids)
        self.keep(COOKIE_CONTROL.services_cookie, services)
        self.keep(COOKIE_CONTROL.enabled_ids_cookie, enabled)

    def sign_in(self, *, access_token: str | None = "knox-1", user: Json | None = None) -> None:
        """A sealed session: of a shopper, or with `access_token=None` of one whose session lost its token."""
        secure = {"sessionToken": "session-1", **({"accessToken": access_token} if access_token else {})}
        session = {"id": OTHER_UUID, "createdAt": 0, "data": {"user": user or {"id": 7}, "secure": secure}}
        self.keep(get_settings().session_name, seal(session, "user-session"))

    async def ask(
        self,
        method: str,
        url: str,
        *,
        body: Any = None,
        headers: Mapping[str, str] | None = None,
        content: Any = None,
    ) -> httpx.Response:
        self.log.clear()
        cookie = "; ".join(f"{name}={value}" for name, value in self._cookies.items())
        return await self._client.request(
            method,
            url,
            json=body,
            content=content,
            headers={**({"cookie": cookie} if cookie else {}), **(headers or {})},
        )

    async def get(self, url: str, **options: Any) -> httpx.Response:
        return await self.ask("GET", url, **options)

    async def post(self, url: str, body: Any = None, **options: Any) -> httpx.Response:
        return await self.ask("POST", url, body=body, **options)

    async def put(self, url: str, body: Any = None, **options: Any) -> httpx.Response:
        return await self.ask("PUT", url, body=body, **options)

    async def delete(self, url: str, **options: Any) -> httpx.Response:
        return await self.ask("DELETE", url, **options)

    # --- what was logged ---

    @property
    def event(self) -> Json:
        """The request's wide event."""
        return next(line for line in reversed(self.log) if "status" in line and "duration" in line)

    def logged(self, action: str) -> list[Json]:
        return [line for line in self.log if line.get("action") == action]


def set_cookies(response: httpx.Response) -> list[str]:
    return response.headers.get_list("set-cookie")


def cart_cookie(response: httpx.Response) -> str | None:
    """The cart the browser holds after `response`: `None` when it says nothing of it, `""` when it drops it."""
    written = [line for line in set_cookies(response) if line.startswith("cart-id=")]
    return written[-1].partition("=")[2].partition(";")[0] if written else None
