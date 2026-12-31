"""Carts, and the quote that says what a checkout charges for one."""

import hashlib
import json
from dataclasses import dataclass, field

from ..clock import Scope, next_number, now, uid
from ..http import ApiError, Row, invalid, money, not_found
from .catalogue import VAT_PERCENT, Catalogue
from .loyalty import POINTS_PER_EURO_OFF, Loyalty
from .people import People
from .promotions import Promotions
from .shipping import CURRENCY, Shipping, compartment

WHOLESALE_PERCENT = 20
MINIMUM_NOT_MET = "discount_code_minimum_not_met"


@dataclass
class Line:
    id: int
    product: int
    quantity: int


@dataclass
class Cart:
    id: int
    uuid: str
    user: int | None = None
    lines: list[Line] = field(default_factory=list)
    coupons: list[str] = field(default_factory=list)
    reminder: bool = False


@dataclass
class Carts:
    people: People
    catalogue: Catalogue
    promotions: Promotions
    shipping: Shipping
    loyalty: Loyalty
    carts: dict[str, Cart] = field(default_factory=dict)
    issued_lines: int = 0
    reservations: int = 0

    # Finding and changing a cart

    def of(self, user: int | None, uuid: str | None) -> Cart:
        """The user's cart, the guest's that `uuid` names, or a new one."""
        if user is not None:
            mine = next((cart for cart in self.carts.values() if cart.user == user), None)
            return mine or self._new(user)
        guest = self.carts.get(uuid or "")
        return guest if guest and guest.user is None else self._new(None)

    def _new(self, user: int | None) -> Cart:
        number = next_number(cart.id for cart in self.carts.values())
        cart = Cart(id=number, uuid=uid(Scope.CART, number), user=user)
        self.carts[cart.uuid] = cart
        return cart

    def add(self, cart: Cart, product: int, quantity: int) -> Line:
        chosen = self.catalogue.product(product)
        line = next((line for line in cart.lines if line.product == product), None)
        wanted = quantity + (line.quantity if line else 0)
        if wanted > chosen.stock:
            raise invalid("quantity", f"Only {chosen.stock} left in stock.", "insufficient_stock")
        if line is None:
            self.issued_lines += 1
            line = Line(id=self.issued_lines, product=product, quantity=0)
            cart.lines.append(line)
        line.quantity = wanted
        return line

    def line(self, cart: Cart, number: int) -> Line:
        for line in cart.lines:
            if line.id == number:
                return line
        raise not_found("No CartItem matches the given query.")

    def change(self, cart: Cart, number: int, quantity: int) -> Line:
        line = self.line(cart, number)
        stock = self.catalogue.product(line.product).stock
        if quantity > stock:
            raise invalid("quantity", f"Only {stock} left in stock.", "insufficient_stock")
        line.quantity = quantity
        if quantity == 0:
            cart.lines.remove(line)
        return line

    def claim(self, user: int, uuid: str) -> tuple[Cart, bool]:
        """Brings what a guest gathered into the cart of the account they signed in to."""
        guest = self.carts.get(uuid)
        mine = self.of(user, None)
        if guest is None or guest.user is not None or not guest.lines:
            return mine, False
        for line in guest.lines:
            stock = self.catalogue.product(line.product).stock
            held = next((other.quantity for other in mine.lines if other.product == line.product), 0)
            if held < stock:
                self.add(mine, line.product, min(line.quantity, stock - held))
        mine.coupons += [code for code in guest.coupons if code not in mine.coupons]
        guest.lines, guest.coupons = [], []
        return mine, True

    def apply_coupon(self, cart: Cart, code: str) -> None:
        offer = self.promotions.by_code(code)
        if offer is None:
            detail = "This code is not valid."
            raise ApiError(400, detail, "discount_code_invalid", reason="discount_code_invalid")
        if self.subtotal(cart) < offer.get("minSubtotal", 0):
            raise ApiError(400, "The cart is too small for this code.", MINIMUM_NOT_MET, reason=MINIMUM_NOT_MET)
        if offer["code"] not in cart.coupons:
            cart.coupons.append(offer["code"])

    # What a cart costs

    def unit_price(self, cart: Cart, product: int) -> float:
        price = self.catalogue.product(product).final_price
        return self.wholesale_offer(product)["finalPrice"] if self.is_wholesale(cart.user) else price

    def is_wholesale(self, user: int | None) -> bool:
        return user is not None and self.people.user(user).wholesale

    @staticmethod
    def wholesale_price(price: float) -> float:
        return money(price * (100 - WHOLESALE_PERCENT) / 100)

    def wholesale_offer(self, product: int) -> Row:
        """What a company that buys wholesale is told of a product's price."""
        price = self.wholesale_price(self.catalogue.product(product).final_price)
        net = money(price / (1 + VAT_PERCENT / 100))
        return {"productId": product, "netPrice": net, "finalPrice": price, "discountPercent": float(WHOLESALE_PERCENT)}

    def subtotal(self, cart: Cart) -> float:
        return money(sum(self.unit_price(cart, line.product) * line.quantity for line in cart.lines))

    def applied(self, cart: Cart) -> list[tuple[Row, float]]:
        """The offers that hold for the cart, each with what it takes off."""
        lines = [(self.catalogue.product(line.product), line.quantity) for line in cart.lines]
        subtotal = self.subtotal(cart)
        found = []
        for offer in self.promotions.rows:
            if offer["code"] and offer["code"] not in cart.coupons:
                continue
            amount = self.promotions.discount(offer, lines, subtotal)
            if amount > 0 or (offer["benefit"] == "FREE_SHIPPING" and subtotal >= offer.get("minSubtotal", 0)):
                found.append((offer, amount))
        return found

    def item(self, cart: Cart, line: Line, locale: str) -> Row:
        product = self.catalogue.product(line.product)
        final = self.unit_price(cart, line.product)
        net = money(final / (1 + VAT_PERCENT / 100))
        saved = money(product.gross - final)
        percent = money(saved / product.gross * 100)
        return {
            "id": line.id,
            "cartId": cart.uuid,
            "product": self.catalogue.record(product, locale),
            "quantity": line.quantity,
            "isPurchasable": product.stock >= line.quantity,
            "availableQuantity": product.stock,
            "weightInfo": {
                "unitWeight": product.weight,
                "totalWeight": product.weight * line.quantity,
                "weightUnit": "g",
            },
            "price": net,
            "finalPrice": final,
            "pricePerUnit": product.price_per_unit(),
            "discountValue": saved,
            "priceSavePercent": percent,
            "discountPercent": percent,
            "vatPercent": VAT_PERCENT,
            "vatValue": money(final - net),
            "totalPrice": money(final * line.quantity),
            "totalDiscountValue": money(saved * line.quantity),
            "createdAt": now(),
            "updatedAt": now(),
            "uuid": uid(Scope.CART_ITEM, line.id),
        }

    def view(self, cart: Cart, locale: str) -> Row:
        items = [self.item(cart, line, locale) for line in cart.lines]
        return {
            "id": cart.id,
            "user": cart.user,
            "uuid": cart.uuid,
            "items": items,
            "mergeWarning": None,
            "totalPrice": self.subtotal(cart),
            "totalDiscountValue": money(sum(item["totalDiscountValue"] for item in items)),
            "totalVatValue": money(sum(item["vatValue"] * item["quantity"] for item in items)),
            "totalItems": sum(line.quantity for line in cart.lines),
            "totalItemsUnique": len(items),
            "totalWeightGrams": self.weight(cart),
            "currency": CURRENCY,
            **self.offers(cart, locale),
            "checkoutReminderRequested": cart.reminder,
            "b2bPricing": self.wholesale_terms(cart),
            "createdAt": now(),
            "updatedAt": now(),
            "lastActivity": now(),
        }

    def offers(self, cart: Cart, locale: str) -> Row:
        """What the store's offers make of the cart."""
        subtotal = self.subtotal(cart)
        applied = self.applied(cart)
        discount = money(min(subtotal, sum(amount for _, amount in applied)))
        payable = money(subtotal - discount)
        coupon_ships = any(offer["benefit"] == "FREE_SHIPPING" for offer, _ in applied)
        return {
            "promotionDiscount": discount,
            "payableTotal": payable,
            "freeThresholdValue": payable,
            "appliedPromotions": [
                {"promotionId": offer["id"], "name": offer[locale], "code": offer["code"], "amount": amount}
                for offer, amount in applied
            ],
            "promotionFreeShipping": coupon_ships,
            "freeShippingProgress": self.shipping_progress(payable, coupon_ships) if cart.lines else None,
            "appliedCouponCodes": [offer["code"] for offer, _ in applied if offer["code"]],
            "appliedCoupons": self._coupons(cart, applied),
            "promotionGiftItems": [],
            "promotionNearMiss": self._near_miss(subtotal, locale) if cart.lines else [],
        }

    def weight(self, cart: Cart) -> int:
        return sum(self.catalogue.product(line.product).weight * line.quantity for line in cart.lines)

    def shipping_progress(self, payable: float, coupon_ships: bool) -> Row:
        threshold = self.shipping.free_from
        free = coupon_ships or payable >= threshold
        return {
            "free": free,
            "source": "promotion" if coupon_ships else "threshold",
            "remainingAmount": None if free else money(threshold - payable),
            "remainingQuantity": None,
            "threshold": threshold,
            "progress": 1 if free else round(payable / threshold, 4),
            "countryCode": "GR",
        }

    def _coupons(self, cart: Cart, applied: list[tuple[Row, float]]) -> list[Row]:
        holding = {offer["code"]: amount for offer, amount in applied}
        rows = []
        for code in cart.coupons:
            offer = self.promotions.by_code(code)
            ships = offer is not None and offer["benefit"] == "FREE_SHIPPING"
            rejection = None if code in holding else MINIMUM_NOT_MET
            effect = {"freeShipping": ships and rejection is None, "gift": False, "rejection": rejection}
            rows.append({"code": code, "amount": holding.get(code, 0), **effect})
        return rows

    def _near_miss(self, subtotal: float, locale: str) -> list[Row]:
        """The automatic offers that a little more would bring."""
        rows = []
        for offer in self.promotions.rows:
            missing = offer.get("minSubtotal", 0) - subtotal
            if offer["code"] is None and 0 < missing <= offer.get("minSubtotal", 0) / 2:
                terms: Row = {"remainingAmount": money(missing), "remainingQuantity": None, "rewardProducts": []}
                rows.append({"promotionId": offer["id"], "name": offer[locale], **terms, "freeShipping": False})
        return rows

    def wholesale_terms(self, cart: Cart) -> Row | None:
        if not self.is_wholesale(cart.user):
            return None
        rules = {"allowPromotions": True, "allowLoyalty": True, "minOrderValue": "0.00", "belowMinimum": False}
        return {"applied": True, "groupName": "Χονδρική", **rules}

    def offered_coupons(self, cart: Cart, locale: str) -> list[Row]:
        lines = [(self.catalogue.product(line.product), line.quantity) for line in cart.lines]
        subtotal = self.subtotal(cart)
        rows = []
        for offer in self.promotions.rows:
            if not offer["code"]:
                continue
            eligible = bool(cart.lines) and subtotal >= offer.get("minSubtotal", 0)
            rows.append(
                {
                    "promotion": self.promotions.public(offer, locale),
                    "code": offer["code"],
                    "personal": False,
                    "eligible": eligible,
                    "reason": None if eligible else MINIMUM_NOT_MET,
                    "discountAmount": self.promotions.discount(offer, lines, subtotal),
                    "freeShipping": offer["benefit"] == "FREE_SHIPPING",
                    "applied": offer["code"] in cart.coupons,
                }
            )
        return rows

    # The quote

    def quote(self, cart: Cart, choices: Row, locale: str) -> Row:
        """What the shopper pays with the choices made so far; a row that waits for one is null."""
        view = self.view(cart, locale)
        payable = view["payableTotal"]
        grams = view["totalWeightGrams"]
        country = choices.get("countryId") or "GR"
        options = self.shipping.options(country, payable, grams)
        ships_free = view["promotionFreeShipping"]
        chosen = self.chosen_option(options, choices)
        shipping = _shipping_row(chosen, ships_free, payable >= self.shipping.free_from) if chosen else None
        pay_way = self._chosen_pay_way(chosen, choices)
        fee = pay_way["cost"] if pay_way else 0.0
        points_off = self._points_off(cart, choices, payable)

        quote = {
            "lines": [_quote_line(item, locale) for item in view["items"]],
            "itemsSubtotal": view["totalPrice"],
            "discountTotal": view["promotionDiscount"],
            "appliedPromotions": view["appliedPromotions"],
            "appliedCoupons": view["appliedCoupons"],
            "blockingCoupon": None,
            "freeThresholdValue": payable,
            "shipping": shipping,
            "paymentMethodFee": {"amount": fee, "waived": False} if pay_way else None,
            "loyaltyDiscount": points_off,
            "giftCardAmount": None,
            "grandTotal": None,
            "amountDue": None,
            "currency": CURRENCY,
            "expectedTotal": None,
            "cartDigest": None,
            "shippingOptions": [
                _quote_option(option, ships_free, payable >= self.shipping.free_from, grams) for option in options
            ],
            "payWays": [
                {"id": way["id"], "key": way["key"], "fee": way["cost"], "waived": False}
                for way in self.shipping.pay_ways
            ],
            "checkoutOffer": None,
        }
        if shipping and pay_way:
            total = money(payable - points_off + shipping["price"] + fee)
            gift = self._gift_cards(choices, total)
            due = money(total - gift)
            quote.update(
                giftCardAmount=gift,
                grandTotal=total,
                amountDue=due,
                expectedTotal={"amount": round(due * 100), "currency": CURRENCY},
                cartDigest=self.digest(cart),
            )
        return quote

    def digest(self, cart: Cart) -> str:
        """Names the lines and coupons, so that an order of a cart changed meanwhile is refused."""
        content = [[(line.product, line.quantity) for line in cart.lines], cart.coupons]
        return hashlib.sha256(json.dumps(content).encode()).hexdigest()

    @staticmethod
    def chosen_option(options: list[Row], choices: Row) -> Row | None:
        """The service asked for. Home delivery names only its kind: the first service of that kind takes it."""
        kind = choices.get("shippingKind")
        provider = choices.get("shippingProviderCode")
        if not kind and not provider:
            return None
        fitting = (
            option
            for option in options
            if kind in (None, "", option["kind"]) and provider in (None, "", option["providerCode"])
        )
        option = next(fitting, None)
        if option is None:
            raise ApiError(
                400, "This delivery is not available.", "shipping_unavailable", reason="shipping_unavailable"
            )
        return option

    def _chosen_pay_way(self, option: Row | None, choices: Row) -> Row | None:
        if not choices.get("payWayId"):
            return None
        pay_way = self.shipping.pay_way(choices["payWayId"])
        if option and pay_way["id"] not in [way["id"] for way in option["payWays"]]:
            detail = "This way to pay is not offered for the delivery."
            raise ApiError(400, detail, "pay_way_unavailable", reason="pay_way_unavailable")
        return pay_way

    def _points_off(self, cart: Cart, choices: Row, payable: float) -> float:
        points = choices.get("loyaltyPointsToRedeem") or 0
        if not points:
            return 0.0
        if cart.user is None or points > self.loyalty.balance(cart.user):
            raise ApiError(400, "Not enough points.", "insufficient_points", reason="insufficient_points")
        return money(min(points / POINTS_PER_EURO_OFF, payable))

    def _gift_cards(self, choices: Row, total: float) -> float:
        codes = choices.get("giftCardCodes") or []
        return money(min(total, sum(self.loyalty.gift_card(code)["balance"] for code in codes)))


def _waived_by(ships_free: bool, over_threshold: bool) -> str | None:
    if ships_free:
        return "promotion"
    return "threshold" if over_threshold else None


def _shipping_row(option: Row, ships_free: bool, over_threshold: bool) -> Row:
    return {"price": 0.0 if ships_free else option["price"], "waivedBy": _waived_by(ships_free, over_threshold)}


def _quote_option(option: Row, ships_free: bool, over_threshold: bool, grams: int) -> Row:
    copied = "providerCode providerName kind exceedsMaxWeight exceedsParcelSize".split()
    return {
        **{name: option[name] for name in copied},
        **_shipping_row(option, ships_free, over_threshold),
        "compartmentSize": compartment(grams) if option["providerCode"] == "boxnow" else None,
    }


def _quote_line(item: Row, locale: str) -> Row:
    product = item["product"]
    return {
        "id": item["id"],
        "productId": product["id"],
        "productName": product["translations"][locale]["name"],
        "mainImagePath": product["mainImagePath"],
        "quantity": item["quantity"],
        "unitPrice": item["finalPrice"],
        "pricePerUnit": item["pricePerUnit"],
        "totalPrice": item["totalPrice"],
        "promotionDiscount": 0.0,
    }
