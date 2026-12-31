"""Where Viva Smart Checkout sends a shopper back to, paid or not.

Viva takes no address per order for a success, only the one its merchant portal holds, so each store's portal must
name its own domain (an ops step per store). It appends `t`, the transaction id (absent on some failures), and `s`,
the order code of the payment. One address serves every language, so each redirect goes to the language the shopper
left the store in.
"""

from typing import Any, Final
from urllib.parse import urlencode

from fastapi import APIRouter
from starlette.responses import Response

from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.django_limits import WRITE_LIMIT_MS
from app.core.error import FetchError
from app.core.parser import parse_data_as
from app.core.payment_language import in_payment_language
from app.core.validation import validated_query
from app.schemas.django import VivaReturnLookupResponse
from app.schemas.orders import VivaReturnQuery
from app.settings import get_settings

router = APIRouter()

_LOOKUP_FAILED: Final = "/cart?paymentError=lookup"
# Django's answers that name no payment of this store.
_NO_SUCH_PAYMENT: Final = (400, 404)


def _page_of(ctx: RequestContext, resolved: dict[str, Any], payment: str, *, via: str) -> str:
    """The page of what was paid for: an order, or a gift card, whose page waits for the webhook to settle it."""
    if resolved["kind"] == "gift_card_purchase":
        ctx.log.info(
            "vivaReturn",
            "resolved gift-card purchase, forwarding to result page",
            purchaseUuid=resolved["purchaseUuid"],
            purchaseStatus=resolved["purchaseStatus"],
        )
        return f"/gift-cards/success?purchase={resolved['purchaseUuid']}"
    ctx.log.info(
        "vivaReturn",
        "resolved order, forwarding to success page",
        orderId=resolved["id"],
        paymentStatus=resolved["paymentStatus"],
        via=via,
    )
    return f"/checkout/success/{resolved['uuid']}?{payment}"


@router.get("/checkout/viva-return")
async def return_from_viva(ctx: Ctx) -> Response:
    """Find what was paid for and send the shopper to its page.

    A GET that settles: for an order still unpaid Django asks Viva and books the payment before it answers, so it has
    a write's time.

    The shopper has just paid. Only Django's own "no such payment" sends them to the cart with "we could not find your
    order". Whatever else kept the answer from us (the time was up, Django was down) says nothing of the payment, so
    `/checkout/checking` says that it is still being checked and leads back here.
    """
    query = await validated_query(ctx, VivaReturnQuery)
    transaction_id, order_code = query.get("t"), query.get("s")
    if not transaction_id and not order_code:
        ctx.log.warn("vivaReturn", "redirect landed without t or s params")
        return ctx.redirect(in_payment_language(ctx, _LOOKUP_FAILED))

    payment = urlencode({name: value for name, value in (("s", order_code), ("t", transaction_id)) if value})
    try:
        response = await backend_fetch(ctx)(
            f"{get_settings().api_base_url}/order/viva_return",
            query={"t": transaction_id, "s": order_code},
            timeout=WRITE_LIMIT_MS,
        )
        # An answer that is neither of the two is no answer, never a redirect to `/checkout/success/None`.
        page = _page_of(
            ctx, parse_data_as(response, VivaReturnLookupResponse), payment, via="t" if transaction_id else "s"
        )
    except Exception as error:
        ctx.log.error(action="vivaReturn:resolveOrder", error=error, transactionId=transaction_id, orderCode=order_code)
        refused = isinstance(error, FetchError) and error.status in _NO_SUCH_PAYMENT
        page = _LOOKUP_FAILED if refused else f"/checkout/checking?{payment}"
    return ctx.redirect(in_payment_language(ctx, page))
