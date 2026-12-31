"""The refusal of marketing email a request that can create an account carries to Django."""

from app.core.context import RequestContext
from app.shared.constants.marketing_opt_out import (
    MARKETING_OPT_OUT_COOKIE,
    MARKETING_OPT_OUT_HEADER,
    MARKETING_OPT_OUT_REFUSED,
)


def marketing_opt_out_headers(ctx: RequestContext, answered: bool | None = None) -> dict[str, str]:
    """The header to send when the shopper refused marketing email, else nothing.

    `answered` is what the request's own form says (`marketing_opt_out`): it wins over the refusal kept from an
    earlier choice of a provider, so a box unticked since is never sent as a refusal. A request with no form
    (a provider's token) has only the kept one.
    """
    kept = ctx.cookie(MARKETING_OPT_OUT_COOKIE) == MARKETING_OPT_OUT_REFUSED
    refused = kept if answered is None else answered
    return {MARKETING_OPT_OUT_HEADER: "1"} if refused else {}


def forget_marketing_opt_out(ctx: RequestContext) -> None:
    """Drop the kept refusal: someone signed in in this browser, so it has no further use."""
    if ctx.cookie(MARKETING_OPT_OUT_COOKIE) is not None:
        ctx.delete_cookie(MARKETING_OPT_OUT_COOKIE)
