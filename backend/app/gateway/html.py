"""What the gateway adds to the HTML the Angular server rendered."""

from typing import Final

from app.core.context import RequestContext
from app.core.csp import stamp_csp_nonce

_HEAD_END: Final = "</head>"


def finish_html(ctx: RequestContext, html: str, *head_parts: str) -> str:
    """The page with `head_parts` at the end of its head, and this request's nonce on every script of it.

    A cached page has no nonce: its policy lets inline scripts run, since a nonce would be reused with the entry.
    """
    additions = "".join(head_parts)
    if additions and _HEAD_END in html:
        html = html.replace(_HEAD_END, f"{additions}{_HEAD_END}", 1)
    nonce = getattr(ctx.state, "csp_nonce", None)
    return stamp_csp_nonce(html, nonce) if nonce else html
