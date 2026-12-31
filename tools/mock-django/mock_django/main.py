"""The mock of the store's Django API: `python -m uvicorn mock_django.main:app --port 8900`."""

import logging
from collections.abc import Callable, Sequence

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException

from .domain.identity import AuthAnswer
from .http import ApiError
from .routers import (
    account,
    allauth,
    blog,
    builder,
    cart,
    catalogue,
    loyalty,
    media,
    messages,
    orders,
    payment,
    promotions,
    search,
    shipping,
    store,
)
from .state import State

API = "/api/v1"
ALLAUTH = "/_allauth/app/v1"
# `search` and `messages` come before the routers whose `/{number}` would take their paths.
SHOP = (
    *(store.router, search.router, catalogue.router, promotions.router, messages.router, account.router, blog.router),
    *(cart.router, shipping.router, orders.router, loyalty.router, builder.public),
)
STAFF = (builder.router,)

log = logging.getLogger("uvicorn.error")


def create_app(
    new_state: Callable[[], State] = State,
    api: Sequence[APIRouter] = (*SHOP, *STAFF),
    others: Sequence[APIRouter] = (payment.router, media.router),
) -> FastAPI:
    """The API over the seed data. `deploy/vercel` brings the state of another store, and pictures of its own."""
    app = FastAPI(title="Mock of the storefront's Django API", docs_url="/docs", redirect_slashes=False)
    app.state.new_mock = new_state
    app.state.mock = new_state()
    for router in api:
        app.include_router(router, prefix=API)
    app.include_router(allauth.router, prefix=ALLAUTH)
    for router in others:
        app.include_router(router)
    app.add_api_route("/__reset", _reset, methods=["POST"], status_code=204)
    app.add_exception_handler(ApiError, _answer)
    app.add_exception_handler(AuthAnswer, _answer)
    app.add_exception_handler(HTTPException, _not_mocked)
    return app


async def _reset(request: Request) -> None:
    """Forgets what visitors have done: the store is as its seed data describes it."""
    request.app.state.mock = request.app.state.new_mock()


async def _answer(_request: Request, error: Exception) -> Response:
    assert isinstance(error, ApiError | AuthAnswer)
    return JSONResponse(error.body, status_code=error.status)


async def _not_mocked(request: Request, error: Exception) -> Response:
    """Tells a path that this mock does not have from a record that does not exist."""
    assert isinstance(error, HTTPException)
    log.warning("not mocked: %s %s", request.method, request.url.path)
    return JSONResponse({"detail": f"The mock has no {request.method} {request.url.path}."}, error.status_code)


app = create_app()
