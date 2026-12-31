"""The language a shopper left for Viva's payment page in.

Viva sends everyone back to the one address its merchant portal holds (``/checkout/viva-return``),
whatever language they left in. The return also names a ``lang``, but that is Viva's page's own.
Stripe needs none of this: its return address is the order's, in the page's language.
"""

from app.core.context import RequestContext
from app.core.locale import request_locale
from app.shared.constants.payment_language import PAYMENT_LANGUAGE_COOKIE, PAYMENT_LANGUAGE_COOKIE_MAX_AGE
from app.shared.i18n.locale_from_path import localized_path
from app.shared.i18n.tenant_locales import served_locale

VIVA_WALLET = "viva_wallet"


def remember_payment_language(ctx: RequestContext, provider: str) -> None:
    """Keep the page's language for the return from Viva.

    The page's "Check again" returns to that address, so the cookie is not dropped once read.
    """
    if provider != VIVA_WALLET:
        return
    ctx.set_cookie(
        PAYMENT_LANGUAGE_COOKIE,
        request_locale(ctx),
        max_age=PAYMENT_LANGUAGE_COOKIE_MAX_AGE,
        path="/checkout/viva-return",
        http_only=True,
        same_site="lax",
    )


def in_payment_language(ctx: RequestContext, path: str) -> str:
    """``path`` in the language the shopper left for the payment in; the store's own when not known."""
    return localized_path(served_locale(ctx.cookie(PAYMENT_LANGUAGE_COOKIE), ctx.tenant), path)
