"""A whole visit in a test: the real application, a browser that keeps its cookies, and Django as respx plays it."""

import inspect
from collections import deque
from collections.abc import AsyncIterator, Callable, Iterator
from typing import Any

import httpx
import orjson
import pytest
import respx

from app.core import context as context_module
from app.core import storage as storage_module
from app.core import user_session as user_session_module
from app.core.context import RequestContext
from app.core.oauth_client import get_oauth_settings
from app.core.storage import reset_cache_storage
from app.core.tenant import clear_tenant_cache
from app.core.user_session import read_user_session, replace_user_session
from app.main import app
from app.settings import get_settings
from tests.accounts.fixtures import EPOCH, STORE_HOST, Json, make_store

DJANGO = "http://backend.test"

type Answer = Json | list[Any] | httpx.Response | Exception | Callable[[httpx.Request], Any]


@pytest.fixture(autouse=True)
def _settings(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """A server of its own for each test: its settings, and nothing left in its caches."""
    for name, value in {
        "API_BASE_URL": f"{DJANGO}/api/v1",
        "DJANGO_URL": DJANGO,
        "APP_SECRET": "a-secret-of-thirty-two-characters-or-more",
        "PUBLIC_BASE_URL": f"https://{STORE_HOST}",
        "CACHE_BASE": "memory",
        "OAUTH_FACEBOOK_CLIENT_ID": "fb-app",
        "OAUTH_FACEBOOK_CLIENT_SECRET": "fb-secret",
        "OAUTH_GOOGLE_CLIENT_ID": "google-app",
        "OAUTH_GOOGLE_CLIENT_SECRET": "google-secret",
    }.items():
        monkeypatch.setenv(name, value)

    def forget() -> None:
        get_settings.cache_clear()
        get_oauth_settings.cache_clear()
        reset_cache_storage()
        clear_tenant_cache()

    forget()
    yield
    forget()


def refusal(status: int, body: Any) -> httpx.Response:
    return httpx.Response(status, json=body)


def body_of(request: httpx.Request) -> Any:
    return orjson.loads(request.content)


def url_of(request: httpx.Request) -> str:
    """The address a request went to, without its query."""
    return str(request.url.copy_with(query=None))


class FakeDjango:
    """Django and allauth (and any other host): they answer what a test says, and keep what they were asked."""

    def __init__(self, router: respx.MockRouter) -> None:
        self.requests: list[httpx.Request] = []
        self.store = make_store()
        self._once: deque[Answer] = deque()
        self._always: Answer | None = None
        router.route().mock(side_effect=self._respond)

    def reply(self, answer: Answer) -> None:
        """Answer every request with this from now on; a function gets the request."""
        self._always = answer

    def reply_once(self, answer: Answer) -> None:
        """Answer the next request with this, before what `reply` says."""
        self._once.append(answer)

    @property
    def last(self) -> httpx.Request:
        return self.requests[-1]

    async def _respond(self, request: httpx.Request) -> httpx.Response:
        # What the gateway itself asks of every store: whose host it is, and where a missing page has moved.
        if request.url.path == "/api/v1/tenant/resolve":
            return httpx.Response(200, json=self.store)
        if request.url.path == "/api/v1/redirects":
            return httpx.Response(200, json={})
        self.requests.append(request)
        answer = self._once.popleft() if self._once else self._always
        if answer is None:
            raise AssertionError(f"The test does not say what {request.method} {request.url} answers")
        if callable(answer):
            answer = answer(request)
            if inspect.isawaitable(answer):
                answer = await answer
        if isinstance(answer, Exception):
            raise answer
        if isinstance(answer, httpx.Response):
            return httpx.Response(answer.status_code, headers=answer.headers, content=answer.content)
        return httpx.Response(200, json=answer)


@pytest.fixture
def django() -> Iterator[FakeDjango]:
    with respx.mock(assert_all_called=False) as router:
        yield FakeDjango(router)


class Browser:
    """A visitor's browser on the store. A request brings the cookies held when it is sent."""

    def __init__(self, http: httpx.AsyncClient) -> None:
        self._http = http

    async def ask(self, method: str, path: str, body: Any = None, **options: Any) -> httpx.Response:
        return await self._http.request(method, path, json=body, **options)

    async def get(self, path: str, **options: Any) -> httpx.Response:
        return await self.ask("GET", path, **options)

    async def post(self, path: str, body: Any = None, **options: Any) -> httpx.Response:
        return await self.ask("POST", path, body, **options)

    def cookie(self, name: str) -> str | None:
        return self._http.cookies.get(name)

    def keep(self, name: str, value: str) -> None:
        self._http.cookies.set(name, value, domain=STORE_HOST)

    def _context(self) -> RequestContext:
        session = get_settings().session_name
        cookie = f"{session}={self.cookie(session) or ''}"
        headers = [(b"host", STORE_HOST.encode()), (b"cookie", cookie.encode())]
        scope = {"type": "http", "method": "GET", "path": "/", "query_string": b"", "headers": headers}
        return RequestContext(scope, _receive_nothing)

    async def hold(self, session: Json) -> None:
        """Put a session in the browser, as an earlier answer would have."""
        ctx = self._context()
        await replace_user_session(ctx, session)
        name = get_settings().session_name
        self.keep(name, ctx.written_cookie(name) or "")

    async def sign_in(self) -> None:
        await self.hold({"user": {"id": 5}, "secure": {"sessionToken": "sess-1", "accessToken": "knox-1"}})

    async def session(self) -> Json:
        """What the browser's session holds now; empty without one."""
        session = await read_user_session(self._context())
        return {name: value for name, value in session.items() if name != "id"}


async def _receive_nothing() -> Any:
    raise AssertionError("This request has no body")


@pytest.fixture
async def browser() -> AsyncIterator[Browser]:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app, raise_app_exceptions=False), base_url=f"https://{STORE_HOST}"
    ) as http:
        yield Browser(http)


class Clock:
    """The server's clock, which stands still until a test moves it."""

    def __init__(self) -> None:
        self._now = float(EPOCH)

    def time(self) -> float:
        return self._now

    def monotonic(self) -> float:
        return self._now

    def advance(self, milliseconds: float) -> None:
        self._now += milliseconds / 1000


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    clock = Clock()
    for module in (context_module, storage_module, user_session_module):
        monkeypatch.setattr(module, "time", clock)
    return clock
