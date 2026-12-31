"""Orders: placing them, what their pages show, paying, cancelling and withdrawing from them."""

from dataclasses import dataclass, field

from ..clock import FAR_FUTURE, Scope, date_in, days_ago, next_number, now, uid
from ..data import read_json
from ..http import ApiError, Row, invalid, money, not_found
from .cart import Cart, Carts
from .catalogue import VAT_PERCENT
from .loyalty import POINTS_PER_EURO_OFF
from .shipping import CURRENCY

CONTACT_FIELDS = "firstName lastName email phone street streetNumber addressLine2 city zipcode customerNotes".split()
# The order's billing fields, and what the company of a user calls them.
BILLING = {
    "billingVatId": "vatId",
    "billingCompanyName": "companyName",
    "billingTaxOffice": "taxOffice",
    "billingActivity": "activity",
    "billingStreet": "billingStreet",
    "billingStreetNumber": "billingStreetNumber",
    "billingCity": "billingCity",
    "billingZipcode": "billingZipcode",
}
BILLING_FIELDS = (*BILLING, "billingCountry")
CANCELABLE = {"PENDING", "PROCESSING"}
ARRIVED = {"DELIVERED", "COMPLETED"}
# How a parcel stands, for each status of its order, in ACS's words and in BOX NOW's.
PARCEL_STATES = {
    "PROCESSING": ("new", "new"),
    "SHIPPED": ("in_transit", "in_depot"),
    "DELIVERED": ("delivered", "delivered"),
    "COMPLETED": ("delivered", "delivered"),
}


@dataclass
class OrderLine:
    id: int
    product: int
    name: str
    price: float
    quantity: int


@dataclass
class Order:
    id: int
    user: int | None
    contact: Row
    lines: list[OrderLine]
    pay_way: int
    provider: str
    kind: str
    status: str = "PENDING"
    payment: str = "PENDING"
    created: str = ""
    shipping: float = 0
    fee: float = 0
    discount: float = 0
    loyalty: float = 0
    gift: float = 0
    coupons: list[str] = field(default_factory=list)
    point: str = ""
    tracking: str = ""
    timeline: list[Row] = field(default_factory=list)
    invoice: bool = False
    canceled: Row | None = None
    # The hosted payment page the order waits at, by the token its return names.
    checkout: str = ""
    success_url: str = ""
    cancel_url: str = ""

    @property
    def items_total(self) -> float:
        return money(sum(line.price * line.quantity for line in self.lines))

    @property
    def total(self) -> float:
        return money(self.items_total + self.shipping + self.fee - self.discount - self.loyalty)

    @property
    def due(self) -> float:
        return money(self.total - self.gift)

    @property
    def uuid(self) -> str:
        return uid(Scope.ORDER, self.id)


@dataclass
class Orders:
    carts: Carts
    orders: dict[int, Order] = field(default_factory=dict)
    withdrawals: list[Row] = field(default_factory=list)
    labels: Row = field(default_factory=dict)

    def __post_init__(self) -> None:
        seed = read_json("orders.json")
        self.labels = {"status": seed["status"], "payment": seed["payment"]}
        self.orders = self._of_the_past(seed["orders"])

    def _of_the_past(self, seed: list[Row]) -> dict[int, Order]:
        return {row["id"]: self._seeded(row) for row in seed}

    def _seeded(self, row: Row) -> Order:
        """An order of the past, at today's prices and to its user's main address."""
        catalogue, shipping = self.carts.catalogue, self.carts.shipping
        lines = []
        for number, (product, quantity) in enumerate(row["lines"], start=1):
            chosen = catalogue.product(product)
            line_id = row["id"] * 10 + number
            lines.append(OrderLine(line_id, product, chosen.names["el"], chosen.final_price, quantity))
        subtotal = sum(line.price * line.quantity for line in lines)
        coupon = self.carts.promotions.by_code(row.get("coupon", ""))
        discount = money(subtotal * coupon["value"] / 100) if coupon else 0
        order = Order(
            id=row["id"],
            user=row["user"],
            contact=self._contact_of(row["user"]),
            lines=lines,
            pay_way=row["payWay"],
            provider=row["provider"],
            kind=row["kind"],
            status=row["status"],
            payment=row["payment"],
            created=days_ago(row["age"]),
            shipping=0
            if subtotal - discount >= shipping.free_from
            else shipping.service(row["provider"], row["kind"])["price"],
            fee=shipping.pay_way(row["payWay"])["cost"],
            discount=discount,
            loyalty=row.get("points", 0) / POINTS_PER_EURO_OFF,
            gift=row.get("giftAmount", 0),
            coupons=[coupon["code"]] if coupon else [],
            point="4" if row["provider"] == "boxnow" else "ATH-02" if row["kind"] == "pickup_point" else "",
            tracking=row.get("tracking", ""),
            invoice=row.get("invoice", False),
        )
        order.timeline = [_step("CREATED", "Η παραγγελία καταχωρήθηκε", order.created)]
        for status, age in row["timeline"]:
            order.timeline.append(_step("STATUS", self.labels["status"][status]["el"], days_ago(age)))
        if "canceled" in row:
            order.canceled = _cancellation(row["canceled"], days_ago(row["timeline"][-1][1]))
        return order

    def _contact_of(self, user: int) -> Row:
        address = self.carts.people.addresses_of(user)[0]
        company = self.carts.people.business.get(user, {})
        billing = {name: company.get(source, "") for name, source in BILLING.items()}
        billing["billingCountry"] = "GR" if company else ""
        copied = {name: address.get(name, "") for name in CONTACT_FIELDS}
        places = {name: address[name] for name in ("country", "region", "floor", "locationType")}
        email = self.carts.people.user(user).email
        return {**copied, **places, **billing, "email": email, "customerNotes": address["notes"]}

    # Reading

    def visible(self, number: int, user: int | None, uuid: str | None) -> Order:
        """An order its shopper may see: their own, or one whose uuid they have."""
        order = self.orders.get(number)
        if order is None or not ((user is not None and order.user == user) or uuid == order.uuid):
            raise not_found("No Order matches the given query.")
        return order

    def by_uuid(self, uuid: str) -> Order:
        for order in self.orders.values():
            if order.uuid == uuid:
                return order
        raise not_found("No Order matches the given query.")

    def of_user(self, user: int) -> list[Order]:
        return [order for order in self.orders.values() if order.user == user]

    def summary(self, order: Order, locale: str) -> Row:
        contact = order.contact
        pay_way = self.carts.shipping.pay_way(order.pay_way)
        floor_and_street = f"{contact['street']} {contact['streetNumber']}".strip()
        service = self.carts.shipping.service(order.provider, order.kind)
        return {
            "id": order.id,
            "user": order.user,
            **{name: contact.get(name, "") for name in (*CONTACT_FIELDS, *BILLING_FIELDS, "floor", "locationType")},
            "country": contact.get("country"),
            "region": contact.get("region"),
            "payWay": order.pay_way,
            "status": order.status,
            "statusDisplay": self.labels["status"][order.status][locale],
            "statusUpdatedAt": order.timeline[-1]["timestamp"],
            "amountDue": order.due,
            "items": [self._item(order, line, locale) for line in order.lines],
            "shippingPrice": order.shipping,
            "paymentMethodFee": order.fee,
            "documentType": "INVOICE" if order.invoice else "RECEIPT",
            "createdAt": order.created,
            "updatedAt": order.timeline[-1]["timestamp"],
            "uuid": order.uuid,
            "totalPriceItems": order.items_total,
            "totalPriceExtra": money(order.shipping + order.fee),
            "discountAmount": order.discount,
            "loyaltyDiscount": order.loyalty,
            "giftCardAmount": order.gift,
            "fullAddress": f"{floor_and_street}, {contact['zipcode']} {contact['city']}",
            "paymentId": f"pay_{order.id}" if order.payment == "COMPLETED" else None,
            "paymentStatus": order.payment,
            "paymentStatusDisplay": self.labels["payment"][order.payment][locale],
            "paymentMethod": pay_way["providerCode"],
            "payWayKey": pay_way["key"],
            "isOnlinePayment": pay_way["settlement"] == "online",
            "isCollectedOnDelivery": pay_way["settlement"] in ("courier_cash", "carrier_terminal"),
            "deliveryMethod": {"providerCode": order.provider, "providerName": service["name"], "kind": order.kind},
            "canBeCanceled": order.status in CANCELABLE,
            "isPaid": order.payment == "COMPLETED",
            "attribution": None,
        }

    def _item(self, order: Order, line: OrderLine, locale: str) -> Row:
        total = money(line.price * line.quantity)
        return {
            "id": line.id,
            "uuid": uid(Scope.ORDER_ITEM, line.id),
            "order": order.id,
            "product": self.carts.catalogue.record(self.carts.catalogue.product(line.product), locale),
            "productName": line.name,
            "sku": f"GS-{line.product:04d}",
            "price": line.price,
            "quantity": line.quantity,
            "isRefunded": False,
            "refundedQuantity": 0,
            "netQuantity": line.quantity,
            "totalPrice": total,
            "createdAt": order.created,
            "updatedAt": order.created,
            "originalQuantity": None,
            "refundedAmount": 0.0,
            "netPrice": total,
            "sortOrder": line.id % 10,
            "notes": "",
        }

    def detail(self, order: Order, locale: str) -> Row:
        contact = order.contact
        parcel = self._parcel(order, locale)
        waits_for_payment = order.status == "PENDING" and order.payment == "PENDING"
        arrives = date_in(2) if order.status in ("PROCESSING", "SHIPPED") else None
        tracking = {
            "trackingNumber": order.tracking,
            "shippingCarrier": order.provider,
            "hasTracking": True,
            "estimatedDelivery": arrives,
            "trackingUrl": f"https://courier.example/{order.tracking}",
        }
        return {
            **self.summary(order, locale),
            "orderTimeline": order.timeline,
            "pricingBreakdown": self.breakdown(order),
            "trackingDetails": tracking if order.tracking else None,
            "hasInvoice": order.invoice,
            "hasSpecimenReceipt": True,
            "boxnowShipment": parcel if order.provider == "boxnow" else None,
            "acsShipment": parcel if order.provider == "acs" else None,
            "shipment": None,
            "shipmentProviderCode": order.provider,
            "loyaltyPointsToEarn": 0 if order.status in ("COMPLETED", "CANCELED") else int(order.items_total),
            "cancellation": order.canceled,
            "appliedCouponCodes": order.coupons,
            "trackingNumber": order.tracking,
            "shippingCarrier": order.provider,
            "customerFullName": f"{contact['firstName']} {contact['lastName']}",
            "isCompleted": order.status == "COMPLETED",
            "isCanceled": order.status == "CANCELED",
            "metaEventIds": {},
            "currency": CURRENCY,
            "isFirstOrder": False,
            "paymentHoldExpiresAt": FAR_FUTURE if waits_for_payment else None,
            "paymentDecidedBy": None,
            "paymentAwaitsReview": False,
            "agentCheckout": None,
            "analyticsPurchase": self._analytics(order, locale),
        }

    @staticmethod
    def breakdown(order: Order) -> Row:
        return {
            "itemsSubtotal": order.items_total,
            "shippingCost": order.shipping,
            "paymentMethodFee": order.fee,
            "extrasTotal": money(order.shipping + order.fee),
            "discount": order.discount,
            "loyaltyDiscount": order.loyalty,
            "giftCardAmount": order.gift,
            "grandTotal": order.total,
            "currency": CURRENCY,
            "amountDue": order.due,
            "remainingAmount": 0.0 if order.payment == "COMPLETED" else order.due,
            "vatTotal": money(order.total - _net(order.total)),
        }

    def _analytics(self, order: Order, locale: str) -> Row:
        """The purchase event's figures: everything net of VAT, which has a row of its own."""
        goods = money(order.items_total - order.discount - order.loyalty)
        items = [
            {
                "itemId": str(line.product),
                "itemName": self.carts.catalogue.product(line.product).names[locale],
                "quantity": line.quantity,
                "price": _net(line.price),
            }
            for line in order.lines
        ]
        tax = money(goods + order.shipping - _net(goods) - _net(order.shipping))
        return {
            "currency": CURRENCY,
            "value": _net(goods),
            "tax": tax,
            "shipping": _net(order.shipping),
            "items": items,
        }

    def _parcel(self, order: Order, locale: str) -> Row | None:
        """The carrier's side of an order that has been handed over."""
        if not order.tracking or order.status not in PARCEL_STATES:
            return None
        acs_state, boxnow_state = PARCEL_STATES[order.status]
        grams = sum(self.carts.catalogue.product(line.product).weight * line.quantity for line in order.lines)
        at = order.timeline[-1]["timestamp"]
        shared = {
            "id": order.id,
            "uuid": uid(Scope.SHIPMENT, order.id),
            "weightGrams": grams,
            "cancelRequestedAt": None,
        }
        dates = {"lastEventAt": at, "createdAt": order.created, "updatedAt": at}
        shown = self.labels["status"][order.status][locale]
        if order.provider == "boxnow":
            locker = next(row for row in self.carts.shipping.lockers if row["externalId"] == order.point)
            return {
                **shared,
                **dates,
                "deliveryRequestId": f"DR-{order.id}",
                "parcelId": order.tracking,
                "lockerExternalId": order.point,
                "parcelState": boxnow_state,
                "parcelStateDisplay": shown,
                "compartmentSize": 1,
                "paymentMode": "prepaid",
                "locker": locker,
                "events": [_boxnow_scan(order, boxnow_state, shown, at)],
                "labelUrl": None,
                "amountToBeCollected": 0.0,
                "allowReturn": True,
            }
        station = next((row for row in self.carts.shipping.stations if row["externalId"] == order.point), None)
        return {
            **shared,
            **dates,
            "voucherNo": order.tracking,
            "shipmentState": acs_state,
            "shipmentStateDisplay": shown,
            "deliveryKind": order.kind,
            "itemQuantity": 1,
            "chargeType": 2,
            "deliveryProducts": "",
            "lastPolledAt": at,
            "deliveryDate": at if order.status in ARRIVED else None,
            "stationDestinationExternalId": order.point,
            "stationBranchDestination": station["branchCode"] if station else "",
            "station": station,
            "events": [_acs_scan(order.id, "ΠΑΡΑΛΑΒΗ ΑΠΟΣΤΟΛΗΣ", "ΑΘΗΝΑ", at)],
            "labelUrl": None,
        }

    # Placing

    def place(self, cart: Cart, body: Row, locale: str) -> Order:
        """Creates the order at the price the shopper was shown, or refuses it with the price it has become."""
        if not cart.lines:
            raise ApiError(400, "The cart is empty.", "cart_invalid", error={"type": "cart_invalid"})
        choices = {**body, "countryId": body.get("countryId") or "GR"}
        quote = self.carts.quote(cart, choices, locale)
        self._refuse_changed(quote, body)
        for line in cart.lines:
            product = self.carts.catalogue.product(line.product)
            if product.stock < line.quantity:
                lacking = {"productId": product.id, "available": product.stock, "requested": line.quantity}
                problem = {"type": "insufficient_stock", **lacking}
                raise ApiError(400, "Not enough stock.", "insufficient_stock", error=problem)

        number = next_number(self.orders)
        lines = []
        for position, line in enumerate(cart.lines, start=1):
            product = self.carts.catalogue.product(line.product)
            product.stock -= line.quantity
            price = self.carts.unit_price(cart, line.product)
            lines.append(OrderLine(number * 10 + position, product.id, product.names[locale], price, line.quantity))
        contact = {name: body.get(name) or "" for name in (*CONTACT_FIELDS, *BILLING_FIELDS, "floor", "locationType")}
        contact.update(country=body.get("countryId"), region=body.get("regionId"))
        option = self.carts.chosen_option(self.carts.shipping.options(choices["countryId"], 0, 0), choices)
        assert option is not None, "a quote has a total only when a service is chosen"
        order = Order(
            id=number,
            user=cart.user,
            contact=contact,
            lines=lines,
            pay_way=body["payWayId"],
            provider=option["providerCode"],
            kind=option["kind"],
            created=now(),
            shipping=quote["shipping"]["price"],
            fee=quote["paymentMethodFee"]["amount"],
            discount=quote["discountTotal"],
            loyalty=quote["loyaltyDiscount"],
            gift=quote["giftCardAmount"],
            coupons=[row["code"] for row in quote["appliedCoupons"] if row["rejection"] is None],
            point=body.get("boxnowLockerId") or body.get("acsStationExternalId") or "",
            invoice=body.get("documentType") == "INVOICE",
        )
        order.timeline = [_step("CREATED", "Η παραγγελία καταχωρήθηκε", now())]
        self.orders[number] = order
        self._collect(order, cart, body)
        return order

    @staticmethod
    def _refuse_changed(quote: Row, body: Row) -> None:
        shown = {
            name: value for name, value in quote.items() if name not in ("shippingOptions", "payWays", "checkoutOffer")
        }
        if quote["expectedTotal"] is None:
            raise invalid("payWayId", "Choose how to pay and how to receive the order.", "required")
        if body.get("expectedCartDigest") != quote["cartDigest"]:
            raise ApiError(409, "The cart has changed.", "cart_changed", error={"type": "cart_invalid", "quote": shown})
        if body.get("expectedTotal") != quote["expectedTotal"]:
            problem = {"type": "invalid_order_data", "quote": shown}
            raise ApiError(409, "The total has changed.", "total_changed", error=problem)

    def _collect(self, order: Order, cart: Cart, body: Row) -> None:
        """Takes the points and gift cards the order was paid with, and empties the cart."""
        loyalty = self.carts.loyalty
        if order.user and body.get("loyaltyPointsToRedeem"):
            points = round(order.loyalty * POINTS_PER_EURO_OFF)
            loyalty.add_points(order.user, -points, "REDEEM", f"Εξαργύρωση στην παραγγελία {order.id}", order.id)
        left = order.gift
        for code in body.get("giftCardCodes") or []:
            used = min(left, loyalty.gift_card(code)["balance"])
            loyalty.spend(code, used, order.id)
            left = money(left - used)
        cart.lines, cart.coupons = [], []

    # Paying

    def open_checkout(self, order: Order, success_url: str, cancel_url: str) -> str:
        order.checkout = f"checkout-{order.id}"
        order.success_url, order.cancel_url = success_url, cancel_url
        return order.checkout

    def pay(self, order: Order) -> None:
        if order.payment != "COMPLETED":
            order.payment = "COMPLETED"
            order.status = "PROCESSING"
            order.timeline.append(_step("PAYMENT", "Η πληρωμή ολοκληρώθηκε", now()))

    # Cancelling and withdrawing

    def cancel(self, order: Order, reason: str) -> None:
        if order.status not in CANCELABLE:
            raise ApiError(400, "This order can no longer be canceled.", "order_not_cancelable")
        order.canceled = _cancellation(reason, now())
        order.canceled["previousStatus"] = order.status
        order.status = "CANCELED"
        order.payment = "REFUNDED" if order.payment == "COMPLETED" else "CANCELED"
        order.timeline.append(_step("STATUS", self.labels["status"]["CANCELED"]["el"], now()))
        for line in order.lines:
            self.carts.catalogue.product(line.product).stock += line.quantity

    def withdrawable(self, order: Order) -> Row:
        """What the shopper can still send back: of a parcel that has arrived, whatever no statement names yet."""
        if order.status not in ("SHIPPED", "DELIVERED"):
            return {"deadline": None, "lines": []}
        stated: dict[int, int] = {}
        for statement in self.withdrawals_of(order):
            for line in statement["lines"]:
                stated[line["item"]] = stated.get(line["item"], 0) + line["quantity"]
        left = ((line, line.quantity - stated.get(line.id, 0)) for line in order.lines)
        lines = [{"item": line.id, "name": line.name, "quantity": quantity} for line, quantity in left if quantity > 0]
        return {"deadline": FAR_FUTURE[:10], "lines": lines}

    def withdrawals_of(self, order: Order) -> list[Row]:
        return [row for row in self.withdrawals if row["orderId"] == order.id]

    def withdraw(self, order: Order, body: Row) -> Row:
        """Records a statement; one sent again under the same key is the statement it was."""
        for row in self.withdrawals:
            if row["key"] == body.get("key"):
                return row
        names = {line["item"]: line["name"] for line in self.withdrawable(order)["lines"]}
        chosen = [line for line in body.get("lines", []) if line["item"] in names]
        if not chosen:
            raise ApiError(400, "There is nothing left to withdraw from.", "withdrawal_not_allowed")
        row = {
            "id": next_number(row["id"] for row in self.withdrawals),
            "key": body.get("key"),
            "orderId": order.id,
            "fullName": body.get("fullName", ""),
            "email": order.contact["email"],
            "reason": body.get("reason") or "",
            "status": "submitted",
            "statusDisplay": "Υποβλήθηκε",
            "submittedAt": now(),
            "lines": [
                {"item": line["item"], "name": names[line["item"]], "quantity": line["quantity"]} for line in chosen
            ],
        }
        self.withdrawals.append(row)
        return row


def _net(price: float) -> float:
    return money(price / (1 + VAT_PERCENT / 100))


def _step(kind: str, description: str, at: str) -> Row:
    return {
        "changeType": kind,
        "timestamp": at,
        "description": description,
        "user": None,
        "previousValue": None,
        "newValue": None,
    }


def _cancellation(reason: str, at: str) -> Row:
    return {"reason": reason, "canceledAt": at, "previousStatus": "PENDING", "shipmentCancel": None}


def _acs_scan(number: int, action: str, place: str, at: str) -> Row:
    scan = {"id": number, "eventTime": at, "checkpointAction": action, "checkpointLocation": place}
    return {**scan, "notes": "", "receivedAt": at}


def _boxnow_scan(order: Order, state: str, shown: str, at: str) -> Row:
    return {
        "id": order.id,
        "webhookMessageId": f"msg-{order.id}",
        "eventType": state,
        "eventTypeDisplay": shown,
        "parcelState": state,
        "eventTime": at,
        "displayName": "",
        "postalCode": "",
        "additionalInformation": "",
        "receivedAt": at,
        "createdAt": at,
    }
