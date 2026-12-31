"""The whole route table: every module's routes are in it, and a more exact path always comes first."""

import re
from collections.abc import Iterator

from fastapi.routing import APIRoute
from starlette.routing import Match

from app.main import app


def _routes() -> list[APIRoute]:
    (included,) = [route for route in app._api.router.routes if hasattr(route, "original_router")]
    return [route for route in included.original_router.routes if isinstance(route, APIRoute)]


def _example_of(path: str) -> str:
    """An address only `path` means: its parameters are words that are no route's own."""
    return re.sub(r"\{[^{}]*\}", "some-value", path)


def _answering(path: str, method: str) -> Iterator[str]:
    scope = {"type": "http", "path": path, "method": method, "root_path": "", "headers": []}
    return (route.path for route in _routes() if route.matches(scope)[0] is Match.FULL)


def test_every_route_answers_its_own_address() -> None:
    wrong = {
        f"{method} {route.path}": answering
        for route in _routes()
        for method in sorted(route.methods)
        if (answering := next(_answering(_example_of(route.path), method), None)) != route.path
    }
    assert wrong == {}


def test_no_address_is_routed_twice() -> None:
    addresses = [
        (method, re.sub(r"\{[^{}]*\}", "{}", route.path)) for route in _routes() for method in sorted(route.methods)
    ]
    assert len(addresses) == len(set(addresses))
    assert len(addresses) > 150
