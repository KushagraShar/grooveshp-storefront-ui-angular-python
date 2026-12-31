"""The invitation (``?ref=<code>``) a browser keeps until its visitor signs up."""

from app.core.context import RequestContext
from app.shared.constants.referral import REFERRAL_CODE_PATTERN, REFERRAL_COOKIE, REFERRAL_HEADER


def referral_code_of(ctx: RequestContext) -> str | None:
    """The invitation this browser keeps, when it is a code (``REFERRAL_CODE_PATTERN``)."""
    code = ctx.cookie(REFERRAL_COOKIE)
    return code if code and REFERRAL_CODE_PATTERN.match(code) else None


def referral_headers(ctx: RequestContext) -> dict[str, str]:
    """The header a request that can create an account or prove its address carries.

    Django then knows who invited the shopper. Empty without an invitation; Django ignores a code
    nobody has, so it never stops a signup.
    """
    code = referral_code_of(ctx)
    return {REFERRAL_HEADER: code} if code else {}


def forget_referral_code(ctx: RequestContext) -> None:
    """Drop the invitation: someone signed in in this browser, so it has no further use."""
    if ctx.cookie(REFERRAL_COOKIE) is not None:
        ctx.delete_cookie(REFERRAL_COOKIE)
