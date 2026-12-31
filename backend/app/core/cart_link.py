"""Links that hand a shopper a cart (``/cart/claim``, ``/cart/restore/<uuid>``)."""

from starlette.responses import Response

from app.core.cart_claim import claim_cart
from app.core.context import RequestContext
from app.core.parser import parse_data_as
from app.core.store_feature import event_store_feature
from app.schemas.base import Uuid
from app.shared.constants.cart_notice import CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_MAX_AGE, CART_NOTICE_LEFT_OUT
from app.shared.i18n.locale_from_path import localized_path
from app.shared.i18n.tenant_locales import served_locale


async def open_cart_link(
    ctx: RequestContext,
    *,
    uuid: str | None,
    locale: str | None,
    say_recovered: bool = False,
) -> Response:
    """Claim the link's cart for the browser session and send the shopper to the cart page.

    The page is in the language the link names, or in the default for one the store does not serve.
    With ``say_recovered`` it welcomes the shopper back: ``recovered=1``, or ``recovered=merged``
    when products of the link were really added to the ones they already had.

    This answer alone tells that products of the link did not fit in the shopper's cart, so the fact
    goes with them to that page, which says it.

    Any failure (a malformed uuid, a link whose cart is gone while the shopper's own holds nothing)
    lands on the cart page with the session untouched. No link takes away a cart that holds products.
    """
    cart_page = localized_path(served_locale(locale, ctx.tenant), "/cart")

    # A store without the cart has nothing to adopt a cart into.
    if not event_store_feature(ctx, "cart"):
        return ctx.redirect(cart_page)

    try:
        claim = await claim_cart(ctx, parse_data_as(uuid, Uuid))
    except Exception as error:
        ctx.log.warn("cartClaim", "cart claim failed, redirecting without session change", error=str(error))
        return ctx.redirect(cart_page)

    if claim["cart"].get("mergeWarning"):
        # Not HttpOnly: the page reads it.
        ctx.set_cookie(
            CART_NOTICE_COOKIE,
            CART_NOTICE_LEFT_OUT,
            max_age=CART_NOTICE_COOKIE_MAX_AGE,
        )
    if not say_recovered:
        return ctx.redirect(cart_page)
    return ctx.redirect(f"{cart_page}?recovered={'merged' if claim['merged'] else '1'}")
