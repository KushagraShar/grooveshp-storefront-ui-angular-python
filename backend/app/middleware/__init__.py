"""What every request passes before a route or a page answers it, in the order of `MIDDLEWARE`.

Each is `async def step(ctx) -> Response | None`: a response ends the request there, `None` lets it go on. What a step
learns it puts on the request's context, and what it says of the answer on `ctx.response_headers`.
"""

from collections.abc import Awaitable, Callable

from starlette.responses import Response

from app.core.context import RequestContext
from app.middleware.ai_ready_gate import ai_ready_gate
from app.middleware.anonymous_session import anonymous_session
from app.middleware.client_log import client_log, user_log
from app.middleware.csp import csp
from app.middleware.customer_accounts import customer_accounts
from app.middleware.device_class import device_class
from app.middleware.indexnow_key import indexnow_key
from app.middleware.locale import locale
from app.middleware.markdown_negotiation import markdown_negotiation
from app.middleware.private_preview_address import private_preview_address
from app.middleware.redirects import www_redirect
from app.middleware.referral import referral
from app.middleware.request_id import request_id
from app.middleware.robots import robots
from app.middleware.tenant import tenant
from app.middleware.tenant_canonical import tenant_canonical
from app.middleware.tenant_favicon import tenant_favicon

type Middleware = Callable[[RequestContext], Awaitable[Response | None]]

MIDDLEWARE: tuple[Middleware, ...] = (
    anonymous_session,
    markdown_negotiation,
    www_redirect,
    request_id,
    robots,
    tenant,
    ai_ready_gate,
    customer_accounts,
    device_class,
    locale,
    user_log,
    client_log,
    csp,
    private_preview_address,
    tenant_canonical,
    indexnow_key,
    tenant_favicon,
    referral,
)
