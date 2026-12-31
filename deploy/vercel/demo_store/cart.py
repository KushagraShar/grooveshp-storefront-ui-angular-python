"""Carts and orders: the stand-in's, with the platform's offers and what the demo accounts have bought."""

from collections.abc import Sequence
from dataclasses import dataclass, field

from mock_django.domain.cart import Cart, Carts
from mock_django.domain.cart import Line as CartLine
from mock_django.domain.catalogue import VAT_PERCENT
from mock_django.domain.orders import CANCELABLE, Order, OrderLine, Orders
from mock_django.http import ApiError, Row, invalid, money
from mock_django.text import LOCALES

from .offers import INVALID, Line, NearMiss, Offer, RecordedPromotions, Verdict, cents
from .people import RecordedMessages
from .recording import read

MOST_OF_ONE = 999
# How the platform names what no order of the recording shows.
STATUS = {"PENDING": {"el": "Εκκρεμεί", "en": "Pending"}}
PAYMENT = {"PENDING": {"el": "Εκκρεμεί", "en": "Pending"}, "COMPLETED": {"el": "Ολοκληρώθηκε", "en": "Completed"}}
CONTACT = (
    "firstName lastName email phone street streetNumber addressLine2 city zipcode customerNotes country region floor "
    "locationType billingVatId billingCompanyName billingTaxOffice billingActivity billingStreet billingStreetNumber "
    "billingCity billingZipcode billingCountry"
).split()


@dataclass
class RecordedCarts(Carts):
    promotions: RecordedPromotions
    wholesale: dict[int, Row] = field(default_factory=dict)
    terms: Row = field(default_factory=dict)
    # Who has ordered before: an offer for a first order is not for them.
    buyers: set[int] = field(default_factory=set)

    def __post_init__(self) -> None:
        account = read("accounts")["wholesale"]
        self.wholesale = {row["productId"]: row for row in account["prices"]}
        self.terms = account["terms"]

    def add(self, cart: Cart, product: int, quantity: int) -> CartLine:
        held = next((line.quantity for line in cart.lines if line.product == product), 0)
        self._refuse_too_many(held + quantity)
        line = super().add(cart, product, quantity)
        cart.lines.sort(key=lambda line: -line.id)
        return line

    def change(self, cart: Cart, number: int, quantity: int) -> CartLine:
        self._refuse_too_many(quantity)
        return super().change(cart, number, quantity)

    @staticmethod
    def _refuse_too_many(quantity: int) -> None:
        if quantity > MOST_OF_ONE:
            raise invalid("quantity", f"At most {MOST_OF_ONE} pieces.", "quantity_too_large")

    # Prices

    def wholesale_offer(self, product: int) -> Row:
        return self.wholesale[product]

    def wholesale_terms(self, cart: Cart) -> Row | None:
        if not self.is_wholesale(cart.user):
            return None
        return {**self.terms, "belowMinimum": self.subtotal(cart) < float(self.terms["minOrderValue"])}

    def item(self, cart: Cart, line: CartLine, locale: str) -> Row:
        """A line; what it saves is told net of VAT, as the platform does."""
        item = super().item(cart, line, locale)
        list_price = item["product"]["price"]
        saved = money(list_price - item["price"]) if item["discountPercent"] else 0.0
        percent = money(saved / list_price * 100)
        reduced = {"discountValue": saved, "priceSavePercent": percent, "discountPercent": percent}
        return {**item, **reduced, "totalDiscountValue": money(saved * line.quantity)}

    # Offers

    def verdict(self, cart: Cart, codes: Sequence[str] | None = None) -> Verdict:
        lines = [
            Line(
                line.id, self.catalogue.product(line.product), line.quantity, cents(self.unit_price(cart, line.product))
            )
            for line in reversed(cart.lines)
        ]
        return self.promotions.judge(lines, cart.coupons if codes is None else codes, cart.user in self.buyers)

    def offers(self, cart: Cart, locale: str) -> Row:
        verdict = self.verdict(cart)
        payable = money(float(cents(self.subtotal(cart)) - verdict.discount))
        ships_free = bool(verdict.ships_free)
        coupons = [self._coupon(code, verdict) for code in cart.coupons]
        return {
            "totalVatValue": money(payable - payable / (1 + VAT_PERCENT / 100)),
            "promotionDiscount": float(verdict.discount),
            "payableTotal": payable,
            "freeThresholdValue": payable,
            "appliedPromotions": [
                {**self._named(entry.offer, locale), "code": entry.offer.code, "amount": float(entry.amount)}
                for entry in verdict.applied
            ],
            "promotionFreeShipping": ships_free,
            "freeShippingProgress": self.shipping_progress(payable, ships_free) if cart.lines else None,
            "appliedCouponCodes": [row["code"] for row in coupons if row["rejection"] is None],
            "appliedCoupons": coupons,
            "promotionGiftItems": [self._gift(offer, gift.id, locale) for offer, gift in verdict.gifts],
            "promotionNearMiss": [self._almost(near, locale) for near in verdict.near],
        }

    def _named(self, offer: Offer, locale: str) -> Row:
        return {"promotionId": offer.id, "name": self.promotions.public(offer.row, locale)["name"]}

    def _gift(self, offer: Offer, product: int, locale: str) -> Row:
        gift = self.promotions.reference(self.catalogue.product(product), locale)
        shown = {"productId": gift["id"], "productName": gift["name"], "productImagePath": gift["mainImagePath"]}
        return {**self._named(offer, locale), **shown, "quantity": offer.row["getQuantity"] or 1}

    def _almost(self, near: NearMiss, locale: str) -> Row:
        return {
            **self._named(near.offer, locale),
            "remainingAmount": None if near.amount is None else float(near.amount),
            "remainingQuantity": near.quantity,
            "rewardProducts": [self.promotions.reference(product, locale) for product in near.rewards],
            "freeShipping": near.offer.benefit == "FREE_SHIPPING",
        }

    @staticmethod
    def _coupon(code: str, verdict: Verdict) -> Row:
        amount = sum(entry.amount for entry in verdict.applied if entry.offer.code == code)
        return {
            "code": code,
            "amount": float(amount),
            "freeShipping": code not in verdict.refused and any(offer.code == code for offer in verdict.ships_free),
            "gift": False,
            "rejection": verdict.refused.get(code),
        }

    def apply_coupon(self, cart: Cart, code: str) -> None:
        """A cart carries one code: a new one takes the place of the last."""
        offer = self.promotions.offer(code)
        if offer is None or offer.code is None:
            raise ApiError(400, "This code is not valid.", INVALID, reason=INVALID)
        refusal = self.verdict(cart, [offer.code]).refused.get(offer.code)
        cart.coupons = [] if refusal else [offer.code]
        if refusal:
            raise ApiError(400, "This code does not fit the cart.", refusal, reason=refusal)

    def offered_coupons(self, cart: Cart, locale: str) -> list[Row]:
        if not cart.lines:
            return []
        without = self.verdict(cart, [])
        rows = []
        for offer in self.promotions.offers:
            if offer.code is None:
                continue
            verdict = self.verdict(cart, [offer.code])
            refusal = verdict.refused.get(offer.code)
            rows.append(
                {
                    "promotion": self.promotions.public(offer.row, locale),
                    "code": offer.code,
                    "personal": False,
                    "eligible": refusal is None and bool(cart.lines),
                    "reason": refusal,
                    "discountAmount": 0.0 if refusal else float(verdict.discount - without.discount),
                    "freeShipping": offer.benefit == "FREE_SHIPPING" and refusal is None and bool(cart.lines),
                    "applied": offer.code in cart.coupons,
                }
            )
        # The one in use first, then what helps most.
        return sorted(
            rows,
            key=lambda row: (
                not row["applied"],
                not row["eligible"],
                -row["discountAmount"],
                not row["freeShipping"],
                row["promotion"]["id"],
            ),
        )

    def quote(self, cart: Cart, choices: Row, locale: str) -> Row:
        quote = super().quote(cart, choices, locale)
        verdict = self.verdict(cart)
        lines = [{**line, "promotionDiscount": float(verdict.off_line(line["id"]))} for line in quote["lines"]]
        return {**quote, "lines": lines}


@dataclass
class RecordedOrders(Orders):
    carts: RecordedCarts
    messages: RecordedMessages = field(kw_only=True)
    # The demo accounts' orders as the platform tells them, by language and number.
    past: dict[str, dict[int, Row]] = field(default_factory=dict)

    def __post_init__(self) -> None:
        super().__post_init__()
        self.labels["status"] |= STATUS
        self.labels["payment"] |= PAYMENT

    def _of_the_past(self, seed: list[Row]) -> dict[int, Order]:
        """The demo accounts' orders, in place of the stand-in's."""
        self.past = {locale: {} for locale in LOCALES}
        for account in read("accounts").values():
            self.carts.buyers.add(account["profile"]["id"])
            for locale, rows in account["orders"].items():
                self.past[locale] |= {row["id"]: row for row in rows}
        return {number: _order(row) for number, row in sorted(self.past["el"].items())}

    # Reading

    def summary(self, order: Order, locale: str) -> Row:
        return self._told(order, locale) or super().summary(order, locale)

    def detail(self, order: Order, locale: str) -> Row:
        return self._told(order, locale) or super().detail(order, locale)

    def _told(self, order: Order, locale: str) -> Row | None:
        """An order of the recording, with what a visitor has changed since."""
        row = self.past[locale].get(order.id)
        if row is None:
            return None
        now_is = {**order.contact, "uuid": order.uuid, "orderTimeline": order.timeline, "cancellation": order.canceled}
        if order.status == row["status"]:
            return {**row, **now_is}
        return {
            **row,
            **now_is,
            "status": order.status,
            "statusDisplay": self.labels["status"][order.status][locale],
            "statusUpdatedAt": order.timeline[-1]["timestamp"],
            "paymentStatus": order.payment,
            "paymentStatusDisplay": self.labels["payment"][order.payment][locale],
            "canBeCanceled": order.status in CANCELABLE,
            "isCanceled": order.status == "CANCELED",
        }

    # Placing

    def place(self, cart: Cart, body: Row, locale: str) -> Order:
        gifts = self.carts.verdict(cart).gifts
        order = super().place(cart, body, locale)
        for place, (offer, gift) in enumerate(gifts, start=len(order.lines) + 1):
            quantity = offer.row["getQuantity"] or 1
            gift.stock -= quantity
            order.lines.append(OrderLine(order.id * 10 + place, gift.id, gift.names[locale], 0.0, quantity))
        if order.user is not None:
            self.carts.buyers.add(order.user)
            self.messages.tell_of_order(order.user, order.id)
        return order


def _order(row: Row) -> Order:
    lines = [
        OrderLine(item["id"], item["product"]["id"], item["productName"], item["price"], item["quantity"])
        for item in row["items"]
    ]
    return Order(
        id=row["id"],
        user=row["user"],
        contact={name: row[name] for name in CONTACT},
        lines=lines,
        pay_way=row["payWay"],
        provider=row["deliveryMethod"]["providerCode"],
        kind=row["deliveryMethod"]["kind"],
        status=row["status"],
        payment=row["paymentStatus"],
        created=row["createdAt"],
        shipping=row["shippingPrice"],
        fee=row["paymentMethodFee"],
        discount=row["discountAmount"],
        loyalty=row["loyaltyDiscount"],
        gift=row["giftCardAmount"],
        coupons=row["appliedCouponCodes"],
        tracking=row["trackingNumber"],
        timeline=row["orderTimeline"],
        invoice=row["documentType"] == "INVOICE",
        canceled=row["cancellation"],
    )
