"""The headers that tell Django WHO is behind a proxied request.

Every call to Django made on a visitor's behalf carries them: without a proof of edge and a client address every
throttle there falls back to one shared internal address, and a single visitor could use up a whole store's budget.
"""

from app.core.context import RequestContext


def visitor_ip(ctx: RequestContext) -> str | None:
    """Cloudflare's `CF-Connecting-IP`, then `True-Client-IP`, then what the proxy in front of us says."""
    return ctx.header("cf-connecting-ip") or ctx.header("true-client-ip") or ctx.client_ip


def client_identity_headers(ctx: RequestContext) -> dict[str, str]:
    """`X-Real-IP` is believed only beside `X-Origin-Verify`, the secret Cloudflare stamps on what passed the edge."""
    headers = {
        "User-Agent": ctx.header("user-agent"),
        "X-Real-IP": visitor_ip(ctx),
        "X-Forwarded-For": ctx.header("x-forwarded-for"),
        "X-Origin-Verify": ctx.header("x-origin-verify"),
    }
    return {name: value for name, value in headers.items() if value}
