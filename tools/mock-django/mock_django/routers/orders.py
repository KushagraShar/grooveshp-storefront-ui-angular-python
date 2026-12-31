"""Orders, their documents, their payment and the withdrawal from them."""

from io import BytesIO

from fastapi import APIRouter, Request, Response
from PIL import Image, ImageDraw, ImageFont

from ..clock import FAR_FUTURE, NOW
from ..context import Body, Caller, Query, Visitor
from ..domain.orders import CONTACT_FIELDS, Order
from ..http import ApiError, Row, not_found, ordered, paginated

router = APIRouter(prefix="/order")
A4 = (595, 842)
CHANGEABLE = (*CONTACT_FIELDS, "country", "region", "floor", "locationType")


def _order(number: int, caller: Visitor, params: Query) -> Order:
    return caller.state.orders.visible(number, caller.user, params.text("uuid"))


def _document(title: str, order: Order) -> Response:
    """A page with the order's number and total: enough to see that the download works."""
    page = Image.new("RGB", A4, "white")
    text = f"{title}\n\nOrder {order.id}\n{order.total:.2f} EUR\n\nDrawn by the mock API"
    ImageDraw.Draw(page).multiline_text((60, 80), text, fill="black", font=ImageFont.load_default(20), spacing=12)
    output = BytesIO()
    page.save(output, "PDF", creationDate=NOW.timetuple(), modDate=NOW.timetuple())
    return Response(output.getvalue(), media_type="application/pdf")


@router.post("", status_code=201)
async def place_order(body: Body, caller: Caller):
    state = caller.state
    order = state.orders.place(state.carts.of(caller.user, caller.cart_id), body, caller.locale)
    return state.orders.detail(order, caller.locale)


@router.get("/my_orders")
async def my_orders(request: Request, caller: Caller, params: Query):
    orders = caller.state.orders
    rows = [orders.summary(order, caller.locale) for order in orders.of_user(caller.signed_in())]
    if status := params.text("status"):
        rows = [row for row in rows if row["status"] == status]
    return paginated(request, ordered(rows, params.text("ordering"), "-createdAt"))


@router.get("/uuid/{uuid}")
async def order_by_uuid(uuid: str, caller: Caller):
    orders = caller.state.orders
    return orders.detail(orders.by_uuid(uuid), caller.locale)


@router.get("/viva_return")
async def viva_return(caller: Caller, params: Query):
    """Which order or gift card has just been paid for: `s` is the token that opened the payment page."""
    token = params.text("s") or ""
    for order in caller.state.orders.orders.values():
        if order.checkout == token != "":
            caller.state.orders.pay(order)
            state = {"status": order.status, "paymentStatus": order.payment}
            return {"kind": "order", "id": order.id, "uuid": order.uuid, **state}
    if token in caller.state.loyalty.purchases:
        purchase = caller.state.loyalty.settle(token)
        return {"kind": "gift_card_purchase", "purchaseUuid": token, "purchaseStatus": purchase["status"]}
    raise not_found("No payment matches this return.")


@router.post("/withdrawal/lookup")
async def look_up_withdrawal(body: Body, caller: Caller):
    return caller.state.orders.withdrawable(_named_order(body, caller))


@router.post("/withdrawal", status_code=201)
async def withdraw(body: Body, caller: Caller):
    orders = caller.state.orders
    return _statement(orders.withdraw(_named_order(body, caller), body))


def _named_order(body: Row, caller: Visitor) -> Order:
    """The order a statement is about: the caller's own, or one named with the email it was placed with."""
    order = caller.state.orders.orders.get(body.get("orderId", 0))
    email = str(body.get("email") or "").lower()
    if order is None or not ((order.user and order.user == caller.user) or email == order.contact["email"].lower()):
        raise ApiError(404, "No order matches this number and email.", "order_not_found")
    return order


def _statement(row: Row) -> Row:
    return {name: value for name, value in row.items() if name != "key"}


@router.get("/{number}")
async def order(number: int, caller: Caller, params: Query):
    return caller.state.orders.detail(_order(number, caller, params), caller.locale)


@router.put("/{number}")
@router.patch("/{number}")
async def change_order(number: int, body: Body, caller: Caller, params: Query):
    order = _order(number, caller, params)
    order.contact.update({name: body[name] for name in CHANGEABLE if name in body})
    return caller.state.orders.detail(order, caller.locale)


@router.post("/{number}/cancel")
async def cancel_order(number: int, body: Body, caller: Caller, params: Query):
    order = _order(number, caller, params)
    caller.state.orders.cancel(order, body.get("reason") or "")
    return caller.state.orders.detail(order, caller.locale)


@router.post("/{number}/create_checkout_session")
async def create_checkout_session(number: int, body: Body, request: Request, caller: Caller, params: Query):
    """Opens the mock's own payment page (`routers/payment.py`) in the provider's place."""
    order = _order(number, caller, params)
    if order.payment == "COMPLETED":
        raise ApiError(409, "This order has been paid.", "order_already_paid")
    token = caller.state.orders.open_checkout(order, body["successUrl"], body["cancelUrl"])
    return {
        "sessionId": token,
        "checkoutUrl": f"{str(request.base_url).rstrip('/')}/pay/{token}",
        "status": "open",
        "amount": f"{order.due:.2f}",
        "currency": "EUR",
        "provider": caller.state.shipping.pay_way(order.pay_way)["providerCode"],
        "expiresAt": FAR_FUTURE,
    }


@router.post("/{number}/reorder")
async def reorder(number: int, caller: Caller, params: Query):
    order = _order(number, caller, params)
    carts = caller.state.carts
    cart = carts.of(caller.user, caller.cart_id)
    added, skipped = [], []
    for line in order.lines:
        wanted = {"productId": line.product, "requestedQuantity": line.quantity}
        try:
            carts.add(cart, line.product, line.quantity)
            added.append({**wanted, "addedQuantity": line.quantity})
        except ApiError as refusal:
            skipped.append({**wanted, "addedQuantity": 0, "reason": refusal.body["code"]})
    return {"cartId": cart.id, "addedItems": added, "skippedItems": skipped}


@router.get("/{number}/invoice")
async def invoice(number: int, request: Request, caller: Caller, params: Query):
    order = _order(number, caller, params)
    if not order.invoice:
        raise not_found("This order has no invoice.")
    totals = caller.state.orders.breakdown(order)
    net = order.total - totals["vatTotal"]
    return {
        "invoiceNumber": f"INV-2026-{order.id}",
        "issueDate": order.created[:10],
        "downloadUrl": f"{str(request.base_url).rstrip('/')}/api/v1/order/{number}/invoice/download?uuid={order.uuid}",
        "subtotal": f"{net:.2f}",
        "totalVat": f"{totals['vatTotal']:.2f}",
        "total": f"{order.total:.2f}",
        "currency": "EUR",
        "vatBreakdown": [{"rate": "24.00", "subtotal": f"{net:.2f}", "vat": f"{totals['vatTotal']:.2f}"}],
    }


@router.get("/{number}/invoice/download")
async def download_invoice(number: int, caller: Caller, params: Query):
    return _document("Invoice", _order(number, caller, params))


@router.get("/{number}/shipment_label")
async def shipment_label(number: int, caller: Caller, params: Query):
    return _document("Shipping label", _order(number, caller, params))


@router.get("/{number}/specimen/download")
async def specimen(number: int, caller: Caller, params: Query):
    return _document("Specimen receipt", _order(number, caller, params))


@router.get("/{number}/withdrawal-eligibility")
async def withdrawal_eligibility(number: int, caller: Caller, params: Query):
    return caller.state.orders.withdrawable(_order(number, caller, params))


@router.get("/{number}/withdrawals")
async def withdrawals(number: int, caller: Caller, params: Query):
    orders = caller.state.orders
    return [_statement(row) for row in orders.withdrawals_of(_order(number, caller, params))]
