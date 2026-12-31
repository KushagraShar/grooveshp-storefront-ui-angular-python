"""A private page's preview has one spelling.

A server reads `%63art` as `cart` where the browser's app does not, and a page they disagree on is drawn by one and not
started by the other. An encoded spelling is sent to the plain one.
"""

from urllib.parse import unquote_to_bytes

from starlette.responses import Response

from app.core.context import RequestContext
from app.shared.i18n.locale_from_path import locale_from_path, localized_path
from app.shared.utils.private_preview import private_preview_of, private_preview_path


async def private_preview_address(ctx: RequestContext) -> Response | None:
    if "%" not in ctx.path:
        return None
    try:
        path = unquote_to_bytes(ctx.path).decode()
    except UnicodeDecodeError:
        return None
    key = private_preview_of(path)
    address = private_preview_path(key) if key else None
    if address is None:
        return None
    query = f"?{ctx.raw_query}" if ctx.raw_query else ""
    return ctx.redirect(f"{localized_path(locale_from_path(path), address)}{query}", 302)
