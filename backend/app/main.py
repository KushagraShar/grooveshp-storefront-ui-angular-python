"""The application: `uvicorn app.main:app`."""

import importlib
import pkgutil
import re
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager
from types import ModuleType
from typing import Any, Final
from urllib.parse import urlsplit

import orjson
from fastapi import APIRouter, FastAPI
from fastapi.middleware.asyncexitstack import AsyncExitStackMiddleware
from starlette.responses import Response
from starlette.routing import BaseRoute
from starlette.types import ASGIApp

from app import api, routes
from app.core.context import current_context
from app.core.http_clients import close_http_clients
from app.core.storage import cache_storage
from app.gateway.asgi import Gateway
from app.settings import Settings, get_settings

_APP_SECRET_MIN_LENGTH: Final = 32


class WireResponse(Response):
    """What a route's plain return value is sent as: JSON, a text as HTML, `None` as an empty 204.

    With the status the route put on its context.
    """

    def __init__(self, content: Any = None, status_code: int = 200, **_options: Any) -> None:
        ctx = current_context()
        status = ctx.status_code if ctx else status_code
        if content is None:
            super().__init__(status_code=204 if status == 200 else status)
        elif isinstance(content, str):
            super().__init__(content, status_code=status, media_type="text/html")
        else:
            super().__init__(orjson.dumps(content), status_code=status, media_type="application/json")


class Api(FastAPI):
    """The routes. A failure passes through to the gateway, which answers it as it does a page's."""

    def build_middleware_stack(self) -> ASGIApp:
        # Without Starlette's own layers for exceptions, which would answer them first. What is left closes the files
        # of a request, and FastAPI's routes do not run without it.
        return AsyncExitStackMiddleware(self.router)


def validate_settings(settings: Settings) -> None:
    """Stop a misconfigured deployment at boot, not at its first visitor."""
    if len(settings.app_secret) < _APP_SECRET_MIN_LENGTH:
        raise RuntimeError(
            f"[startup] APP_SECRET must be set, at least {_APP_SECRET_MIN_LENGTH} characters. "
            "Generate one with: openssl rand -base64 32"
        )
    # The upstream origins decide which calls carry the visitor's identity and the shared secret: a value that is no
    # absolute URL would silently match nothing (`backend:8000` parses, as a URL whose SCHEME is `backend`).
    for name in ("api_base_url", "django_url", "agent_gateway_url"):
        value: str = getattr(settings, name)
        parts = urlsplit(value)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            raise RuntimeError(f"[startup] {name.upper()} must be an absolute http(s) URL, got {value!r}.")


def _routes_under(package: ModuleType) -> Iterator[BaseRoute]:
    """The routes of every module's `router` below `package`: a new file needs no registration."""
    for found in pkgutil.walk_packages(package.__path__, f"{package.__name__}."):
        router = getattr(importlib.import_module(found.name), "router", None)
        if isinstance(router, APIRouter):
            yield from router.routes


def _generality(route: BaseRoute) -> list[int]:
    """How much each segment of a route's path takes: a fixed word, part of one, any word, any rest of the path.

    In this order a more exact path is asked first, whichever module it is in: `/products/search` is no product's id.
    """
    path: str = getattr(route, "path", "")
    return [
        0 if "{" not in segment else 3 if ":path}" in segment else 2 if re.fullmatch(r"\{[^{}]*\}", segment) else 1
        for segment in path.split("/")
    ]


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    validate_settings(get_settings())
    await cache_storage().start()
    yield
    await cache_storage().close()
    await close_http_clients()


def create_app() -> Gateway:
    # No generated documentation: the API's description is Django's, under `/openapi`.
    application = Api(openapi_url=None, redirect_slashes=False, lifespan=_lifespan, default_response_class=WireResponse)
    every_route = sorted([*_routes_under(api), *_routes_under(routes)], key=_generality)
    application.include_router(APIRouter(routes=every_route))
    return Gateway(application)


app = create_app()
