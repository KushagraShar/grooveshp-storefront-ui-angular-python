"""What every route that asks allauth is built with.

django-allauth's headless API answers its `app` client with the session's tokens in `meta`. They stay on this
server, in the sealed session; `all_auth_handler` is what keeps them from the browser, on every way out.
"""

from collections.abc import Awaitable, Callable, Mapping
from functools import wraps
from typing import Any, Concatenate

from app.core.all_auth_tokens import without_all_auth_tokens
from app.core.auth import get_all_auth_headers, process_all_auth_session
from app.core.backend_fetch import backend_fetch
from app.core.context import RequestContext
from app.core.error import handle_all_auth_error
from app.core.parser import parse_data_as
from app.core.user_session import while_session_may_change
from app.settings import get_settings

type ErrorAnswer = Callable[[RequestContext, Exception], Awaitable[Any]]
type AllAuthRoute[**P] = Callable[Concatenate[RequestContext, P], Awaitable[Any]]


def all_auth_handler[**P](
    on_error: ErrorAnswer = handle_all_auth_error,
) -> Callable[[AllAuthRoute[P]], AllAuthRoute[P]]:
    """The decorator of every route that asks allauth: whatever it answers goes to the browser without tokens.

    `on_error` answers a failure: `handle_all_auth_error` raises it, `forward_all_auth_flow` returns allauth's
    4xx body with its status, for the routes whose client reads the `errors` or the pending flow in it (a wrong
    password, the second step of a sign-in). Both bring the stored session in line with the answer.

    A request that does something, never a read, may change the shopper's session, which is noted while it is out
    (`while_session_may_change`).
    """

    def decorate(route: AllAuthRoute[P]) -> AllAuthRoute[P]:
        @wraps(route)
        async def answer(ctx: RequestContext, *args: P.args, **kwargs: P.kwargs) -> Any:
            async def ask() -> Any:
                try:
                    return await route(ctx, *args, **kwargs)
                except Exception as error:
                    return await on_error(ctx, error)

            body = await ask() if ctx.method == "GET" else await while_session_may_change(ctx, ask)
            return without_all_auth_tokens(body)

        return answer

    return decorate


async def ask_all_auth(
    ctx: RequestContext,
    path: str,
    *,
    method: str = "GET",
    query: Mapping[str, Any] | None = None,
    body: Any = None,
    headers: Mapping[str, str] | None = None,
) -> Any:
    """allauth's answer to `path` (below `/_allauth/app/v1`), asked with the tokens the visitor's session holds.

    `headers` go beside those tokens and the visitor's identity.
    """
    return await backend_fetch(ctx)(
        f"{get_settings().django_url}/_allauth/app/v1{path}",
        method=method,
        query=query,
        body=body,
        headers={**await get_all_auth_headers(ctx), **(headers or {})},
    )


async def ask_and_keep_session(
    ctx: RequestContext,
    path: str,
    model: Any,
    *,
    method: str = "POST",
    body: Any = None,
    headers: Mapping[str, str] | None = None,
) -> Any:
    """`ask_all_auth` for a step that may sign the shopper in or move their session on.

    The answer is read as `model`, and what it says of the session (its tokens, the account once signed in) is kept.
    """
    response = await ask_all_auth(ctx, path, method=method, body=body, headers=headers)
    answer = parse_data_as(response, model)
    await process_all_auth_session(ctx, answer)
    return answer
