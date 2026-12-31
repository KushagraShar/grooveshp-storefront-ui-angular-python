"""The real application between a visitor and what is behind it: Django for some stores, and the Angular server."""

import base64
from collections.abc import Callable, Mapping
from typing import Any
from urllib.parse import parse_qs

import httpx
import orjson

from app.core.sealed_cookie import seal
from app.schemas import django as schemas
from app.settings import get_settings
from tests.commerce.samples import OTHER_UUID, Json, sample
from tests.commerce.shop import API, Sent

HOST = "shop.test"
OTHER_HOST = "other.test"
SSR = "http://ssr.test"
SSR_SECRET = "what-the-angular-server-proves-itself-with"

type Reply = httpx.Response | Json | list[Any]
type Render = Callable[[httpx.Request], httpx.Response]

# Ids that widen the policy or name a service. A store has none unless its test gives it one.
_IDS = ("metaPixelId", "tiktokPixelId", "gaTrackingId", "googleAdsConversionId")


def make_store(host: str = HOST, **config: Any) -> Json:
    """A store with every feature on, its two languages, and no third party."""
    features = {**dict.fromkeys(schemas.StoreFeatures.model_fields, True), **config.pop("features", {})}
    return sample(
        schemas.TenantConfig,
        **{
            "schemaName": host.partition(".")[0],
            "name": host,
            "primaryDomain": host,
            "defaultLocale": "el",
            "availableLocales": ["el", "en"],
            **dict.fromkeys((*_IDS, "apiDomain", "assetsDomain", "staticDomain"), ""),
            "features": features,
            **config,
        },
    )


def html(body: str = "a page", status: int = 200, **headers: str) -> httpx.Response:
    """What the Angular server answers."""
    document = f"<html><head><title>t</title></head><body>{body}<script>1</script></body></html>"
    sent = {name.replace("_", "-"): value for name, value in headers.items()}
    return httpx.Response(status, html=document, headers=sent)


def context_of_page(request: httpx.Request) -> Json:
    """What the Angular server was told of the page it is to render."""
    encoded = request.headers["x-storefront-context"]
    return orjson.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))


class Upstreams:
    """Everything this server calls."""

    def __init__(self) -> None:
        self.stores: dict[str, Json] = {HOST: make_store(), OTHER_HOST: make_store(OTHER_HOST)}
        # What asking for a store answers instead, by its host.
        self.lookup_failures: dict[str, httpx.Response | Exception] = {}
        self.lookups: list[str] = []
        # Django's answers by path, or by `METHOD path`. A list is worked off, its last one staying.
        self.answers: dict[str, Reply | list[Reply] | Callable[[Sent], Reply]] = {
            "/builder/published": sample(schemas.BuilderPublishedIndexResponse),
            "/redirects": {},
        }
        self.calls: list[Sent] = []
        # The Angular server, and what it was asked for.
        self.render: Render = lambda request: html(f"page {request.url.raw_path.decode()}")
        self.renders: list[httpx.Request] = []

    # --- what a test says ---

    def store(self, host: str = HOST, **config: Any) -> None:
        self.stores[host] = {**self.stores.get(host, make_store(host)), **config}

    def switch_off(self, *features: str, host: str = HOST) -> None:
        self.stores[host]["features"] |= dict.fromkeys(features, False)

    # --- what it reads ---

    def calls_to(self, path: str) -> list[Sent]:
        return [call for call in self.calls if call.path == path]

    @property
    def contexts(self) -> list[Json]:
        return [context_of_page(request) for request in self.renders]

    # --- the servers ---

    def answer_django(self, request: httpx.Request) -> httpx.Response:
        path = str(request.url.copy_with(query=None)).removeprefix(API)
        query = {name: ",".join(values) for name, values in parse_qs(request.url.query.decode(), True).items()}
        if path == "/tenant/resolve":
            return self._look_up(query["domain"])
        sent = Sent(request.method, path, query, request.headers, request.content)
        self.calls.append(sent)
        answer = self.answers.get(f"{request.method} {path}", self.answers.get(path))
        if callable(answer):
            answer = answer(sent)
        elif isinstance(answer, list) and answer and isinstance(answer[0], httpx.Response):
            answer = answer.pop(0) if len(answer) > 1 else answer[0]
        if answer is None:
            return httpx.Response(404, json={"detail": f"No test answers {path}"})
        if isinstance(answer, httpx.Response):
            # A response can be read once, and a test may ask twice.
            return httpx.Response(answer.status_code, headers=answer.headers, content=answer.content)
        return httpx.Response(200, json=answer)

    def _look_up(self, domain: str) -> httpx.Response:
        self.lookups.append(domain)
        failure = self.lookup_failures.get(domain)
        if isinstance(failure, Exception):
            raise failure
        if failure is not None:
            return httpx.Response(failure.status_code, content=failure.content)
        if domain not in self.stores:
            return httpx.Response(404, json={"detail": "No such store"})
        return httpx.Response(200, json=self.stores[domain])

    def answer_ssr(self, request: httpx.Request) -> httpx.Response:
        self.renders.append(request)
        return self.render(request)


class Visitor:
    """A browser: it sends the cookies it holds, and keeps none by itself."""

    def __init__(self, client: httpx.AsyncClient) -> None:
        self._client = client
        self.cookies: dict[str, str] = {}

    def sign_in(self, *, user_id: int = 7, access_token: str = "knox-1") -> None:
        data = {"user": {"id": user_id}, "secure": {"accessToken": access_token, "sessionToken": "session-1"}}
        session = {"id": OTHER_UUID, "createdAt": 0, "data": data}
        self.cookies[get_settings().session_name] = seal(session, "user-session")

    async def ask(
        self,
        method: str,
        url: str,
        *,
        host: str = HOST,
        headers: Mapping[str, str] | None = None,
        body: Any = None,
        content: Any = None,
    ) -> httpx.Response:
        cookie = "; ".join(f"{name}={value}" for name, value in self.cookies.items())
        sent = {"host": host, **({"cookie": cookie} if cookie else {}), **(headers or {})}
        return await self._client.request(method, url, headers=sent, json=body, content=content)

    async def get(self, url: str, **options: Any) -> httpx.Response:
        return await self.ask("GET", url, **options)

    async def post(self, url: str, body: Any = None, **options: Any) -> httpx.Response:
        return await self.ask("POST", url, body=body, **options)

    async def load(self, url: str, **options: Any) -> httpx.Response:
        """A page, as the browser itself loads it."""
        headers = {"accept": "text/html", "sec-fetch-dest": "document", **options.pop("headers", {})}
        return await self.get(url, headers=headers, **options)
