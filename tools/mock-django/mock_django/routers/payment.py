"""The payment providers' hosted page, as the mock draws it: one button pays and the other gives up."""

from html import escape
from urllib.parse import urlsplit

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, RedirectResponse

from ..http import not_found
from ..state import State

router = APIRouter()
RETURN_PATH = "/checkout/viva-return"


def _page(amount: str, paid: str, canceled: str) -> str:
    style = "font:18px system-ui;max-width:28rem;margin:15vh auto;padding:0 1rem"
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Mock payment page</title>
<body style="{style}"><h1>Mock payment page</h1><p>No money moves. Amount: <strong>{escape(amount)}</strong></p>
<p><a id="pay" href="{escape(paid)}">Pay</a></p>
<p><a id="cancel" href="{escape(canceled)}">Cancel</a></p></body></html>"""


@router.get("/pay/{token}", response_class=HTMLResponse)
async def pay(token: str, request: Request):
    """Where a checkout sends the shopper. Stripe returns to the address the order names; Viva to one of the store's.

    The store is the one the shopper came from, by the `Referer`: Viva has no address per payment.
    """
    state: State = request.app.state.mock
    came_from = urlsplit(request.headers.get("referer", ""))
    store = f"{came_from.scheme or 'http'}://{came_from.netloc or 'localhost:3100'}"
    viva = f"{store}{RETURN_PATH}?t={token}&s={token}"
    order = next((order for order in state.orders.orders.values() if order.checkout == token), None)
    if order is not None:
        is_viva = state.shipping.pay_way(order.pay_way)["providerCode"] == "viva_wallet"
        paid = viva if is_viva else str(request.url_for("settle", token=token))
        return _page(f"{order.due:.2f} EUR", paid, order.cancel_url)
    if token in state.loyalty.purchases:
        return _page(f"{state.loyalty.purchase(token)['amount']} EUR", viva, f"{store}/gift-cards")
    raise not_found("No payment page is open under this address.")


@router.get("/pay/{token}/settle", name="settle")
async def settle(token: str, request: Request):
    """Books a card payment, as the provider's webhook would, and returns the shopper."""
    state: State = request.app.state.mock
    order = next((order for order in state.orders.orders.values() if order.checkout == token), None)
    if order is None:
        raise not_found("No payment page is open under this address.")
    state.orders.pay(order)
    address = order.success_url.replace("{CHECKOUT_SESSION_ID}", token)
    return RedirectResponse(address, status_code=303)
