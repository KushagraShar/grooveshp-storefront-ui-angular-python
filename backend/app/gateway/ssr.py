"""Pages rendered by the Angular server."""

from dataclasses import dataclass, field
from functools import lru_cache
from html import escape
from typing import Any, Final

import httpx

from app.builder.ai_surfaces import markdown_twin
from app.builder.theme_head import theme_head_html
from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.core.http_clients import http_clients
from app.core.log import log
from app.core.robots import NOT_INDEXED
from app.gateway.html import finish_html
from app.gateway.page_context import encode_context, page_context
from app.settings import get_settings
from app.shared.constants.degraded_render import DEGRADED_RENDER_HEADER
from app.shared.utils.degraded_render import is_degraded_render

CONTEXT_HEADER: Final = "x-storefront-context"
# Of the visitor's request, what a page rendered for them may read. A cached page is handed none of it.
_VISITOR_HEADERS: Final = ("cookie", "user-agent", "accept-language", "referer")
# Of the Angular server's answer, what reaches the visitor; the rest is between the two servers.
_KEPT_HEADERS: Final = ("content-type", "location", "cache-control", "x-robots-tag")
_AGENTS_GUIDE: Final = '<link rel="describedby" href="/llms.txt">'
_NOT_INDEXED_META: Final = f'<meta name="robots" content="{NOT_INDEXED}">'


# For whoever does not follow the `Location` header.
_REDIRECT: Final = '<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0; url={}"></head></html>'


@dataclass(frozen=True, slots=True)
class RenderedPage:
    status: int
    body: str = ""
    headers: dict[str, str] = field(default_factory=dict)
    # A part of the page is a fallback: it must reach no cache.
    degraded: bool = False


@lru_cache(maxsize=1)
def _browser_document() -> str | None:
    """The page the app draws by itself in the browser, as the build made it."""
    document = get_settings().browser_dir / "index.csr.html"
    return document.read_text(encoding="utf-8") if document.is_file() else None


def _finished(
    ctx: RequestContext, status: int, document: str, headers: dict[str, str], head: str, *, degraded: bool
) -> RenderedPage:
    """A document with `head` in its head. A failed page is never to be indexed, whatever its address says."""
    headers = {"content-type": "text/html;charset=utf-8", **headers}
    if status >= 400:
        headers["x-robots-tag"] = NOT_INDEXED
        head += _NOT_INDEXED_META
    elif twin := markdown_twin(ctx.tenant, ctx.path):
        head += f'<link rel="alternate" type="text/markdown" href="{escape(twin)}">{_AGENTS_GUIDE}'
    return RenderedPage(status, finish_html(ctx, document, head), headers, degraded)


async def render_page(
    ctx: RequestContext, url: str, *, anonymous: bool = False, error: dict[str, Any] | None = None
) -> RenderedPage:
    """The page at `url` (path and query), finished: the store's theme in its head, the nonce on its scripts.

    `anonymous`: the page is cached and replayed, so it is rendered for nobody. `error`: the app shows this failure.
    While the Angular server is down it is the app without a rendered page, which the browser draws by itself. A render
    that broke raises: the app has no page of its own for that.
    """
    settings = get_settings()
    context = await page_context(ctx, url.partition("?")[0], anonymous=anonymous, error=error)
    headers = {
        CONTEXT_HEADER: encode_context(context),
        "accept": "text/html",
        "accept-encoding": "identity",
        "x-forwarded-host": ctx.host,
        "x-forwarded-proto": ctx.protocol,
        "x-ssr-secret": settings.ssr_secret,
    }
    if not anonymous:
        headers |= {name: value for name in _VISITOR_HEADERS if (value := ctx.header(name))}
    head = await theme_head_html(ctx)
    try:
        answer = await http_clients().ssr.get(f"{settings.ssr_origin}{url}", headers=headers)
    except httpx.HTTPError as failure:
        log.error("ssr", "The Angular server did not answer", url=ctx.path, error=failure)
        document = _browser_document()
        if document is None:
            raise
        return _finished(ctx, error["status"] if error else 200, document, {}, head, degraded=True)

    kept = {name: answer.headers[name] for name in _KEPT_HEADERS if name in answer.headers}
    if not anonymous:
        # The session was read or ended while the page was drawn, by a call the browser saw nothing of.
        for cookie in answer.headers.get_list("set-cookie"):
            ctx.pass_on_cookie(cookie)
    if 300 <= answer.status_code < 400:
        location = escape(kept.get("location", ""))
        return RenderedPage(answer.status_code, _REDIRECT.format(location), {**kept, "content-type": "text/html"})
    if answer.status_code >= 500 and error is None:
        log.error("ssr", "The Angular server failed to render a page", url=ctx.path, status=answer.status_code)
    if answer.status_code >= 500 and "text/html" not in kept.get("content-type", ""):
        raise HttpError(500)
    # A failure keeps its own status, whatever the app says of the page that shows it.
    status = error["status"] if error else answer.status_code
    degraded = DEGRADED_RENDER_HEADER in answer.headers or is_degraded_render(ctx)
    return _finished(ctx, status, answer.text, kept, head, degraded=degraded)
