"""The ASGI application the server runs: every request passes here first.

1. The files of the build, by the address alone.
2. The steps of `app/middleware`, in order: the store, the language, the policy. One may answer.
3. A route of the API or a document (`app/api`, `app/routes`), answered by FastAPI.
4. Anything else is a page, out of the page cache or rendered by the Angular server.

A failure anywhere becomes one answer (`answer_failure`), and every answer but a file leaves through `Answer`.
"""

from typing import Final

from fastapi import FastAPI
from starlette.responses import Response
from starlette.routing import Match
from starlette.types import Receive, Scope, Send

from app.core.context import RequestContext, attach_context, bind_context
from app.core.django_limits import is_read
from app.core.exceptions import HttpError
from app.core.render_budget import render_budget, within_render_budget
from app.gateway.answer import Answer
from app.gateway.errors import answer_failure
from app.gateway.internal import GATEWAY_SCOPE_KEY, collect
from app.gateway.pages import answer_page
from app.gateway.route_rules import CACHED_DOCUMENTS, answer_cached_document, moved_address
from app.gateway.static_files import StaticFiles
from app.middleware import MIDDLEWARE

# When the visitor's own request arrived, on a call the Angular server makes for the page it renders.
ARRIVED_AT_HEADER: Final = "x-ssr-arrived-at"
# Nobody reads a log line of these: images and probes.
_UNLOGGED_PREFIXES: Final = ("/_ipx/", "/img/", "/platform-favicon/", "/api/icons/", "/api/_alive", "/api/_build")


class Gateway:
    def __init__(self, api: FastAPI) -> None:
        self._api = api
        self._files = StaticFiles()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._api(scope, receive, send)
            return
        scope[GATEWAY_SCOPE_KEY] = self
        ctx = RequestContext(scope, receive)
        attach_context(scope, ctx)
        bind_context(ctx)

        file = self._files.answer(ctx)
        if file is not None:
            await file(scope, receive, send)
            return

        answer = Answer(ctx, send)
        failure: Exception | None = None
        try:
            await self._respond(ctx, scope, receive, answer)
        except Exception as error:
            if answer.has_started:
                # The client has part of the answer: the server closes the connection on what it is told here.
                raise
            failure = error
            response = await answer_failure(ctx, error)
            await response(scope, receive, answer.send)
        finally:
            if not ctx.path.startswith(_UNLOGGED_PREFIXES):
                ctx.log.emit(answer.status or 500, failure)

    async def _respond(self, ctx: RequestContext, scope: Scope, receive: Receive, answer: Answer) -> None:
        response = moved_address(ctx) or await self._pass_middleware(ctx)
        if response is None and self._has_route(scope):
            rule = CACHED_DOCUMENTS.get(ctx.path) if ctx.method in ("GET", "HEAD") else None
            if rule is not None:
                response = await answer_cached_document(ctx, rule, self._answer_of_route)
            elif ctx.is_ssr and (arrived_at := ctx.header(ARRIVED_AT_HEADER)) and is_read(ctx.method, ctx.path):
                response = await self._answer_page_read(ctx, scope, float(arrived_at))
            else:
                await self._api(scope, receive, answer.send)
                return
        if response is None:
            if ctx.path == "/api" or ctx.path.startswith("/api/"):
                raise HttpError(404, status_text=f"Page not found: {ctx.path}")
            response = await answer_page(ctx)
        await response(scope, receive, answer.send)

    async def _pass_middleware(self, ctx: RequestContext) -> Response | None:
        for step in MIDDLEWARE:
            response = await step(ctx)
            if response is not None:
                return response
        return None

    def _has_route(self, scope: Scope) -> bool:
        return any(route.matches(scope)[0] is not Match.NONE for route in self._api.router.routes)

    async def _answer_page_read(self, ctx: RequestContext, scope: Scope, arrived_at: float) -> Response:
        """A read of a page being rendered: one time budget for all of them, from the visitor's own arrival.

        The answer is held until it is whole, since one that comes too late must not be sent.
        """
        body = await ctx.request.body()
        with render_budget(arrived_at):
            return await within_render_budget(collect(self._api, scope, body))

    async def _answer_of_route(self, ctx: RequestContext) -> Response:
        """What the route at the context's address answers a visitor it knows nothing of."""
        scope = dict(ctx.request.scope)
        attach_context(scope, ctx)
        return await collect(self._api, scope)
