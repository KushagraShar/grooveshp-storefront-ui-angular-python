"""What the store's offers take off a cart, by the platform's own rules.

Two kinds meet on a line: offers that combine with others, which share it, and one that does not, which has it alone.
Each line goes to whichever way the shopper pays least.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal
from math import ceil

from mock_django.domain.catalogue import Product
from mock_django.domain.promotions import Promotions
from mock_django.http import Row

from .recording import read

CENT = Decimal("0.01")
NOTHING = Decimal(0)
# The holder of a line that the combining offers share.
TOGETHER = -1

INVALID = "discount_code_invalid"
MINIMUM_NOT_MET = "discount_code_minimum_not_met"
NOT_APPLICABLE = "discount_code_not_applicable"
NOT_COMBINED = "discount_code_combination_disallowed"
NOT_ELIGIBLE = "discount_code_user_ineligible"
GIFT_UNAVAILABLE = "discount_code_gift_unavailable"

type Shares = dict[int, Decimal]


def cents(amount: float | Decimal) -> Decimal:
    return Decimal(str(amount)).quantize(CENT, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class Line:
    """Some pieces of one product, at the price this shopper pays for one."""

    id: int
    product: Product
    quantity: int
    price: Decimal

    @property
    def total(self) -> Decimal:
        return self.price * self.quantity


@dataclass(frozen=True)
class Offer:
    row: Row
    categories: frozenset[int]
    products: frozenset[int]
    rewards: tuple[int, ...]

    @property
    def id(self) -> int:
        return self.row["id"]

    @property
    def code(self) -> str | None:
        return self.row["code"]

    @property
    def benefit(self) -> str:
        return self.row["benefitType"]

    def covered(self, lines: Iterable[Line]) -> list[Line]:
        """The lines it counts and discounts."""
        scope = self.row["targetScope"]
        return [
            line
            for line in lines
            if (scope != "CATEGORIES" or line.product.category in self.categories)
            and (scope != "PRODUCTS" or line.product.id in self.products)
            and not (self.row["excludeDiscountedProducts"] and line.product.discount)
        ]

    def refusal(self, lines: Sequence[Line], has_ordered: bool) -> str | None:
        """Why the cart does not earn it, if it does not."""
        covered = self.covered(lines)
        if not covered:
            return NOT_APPLICABLE
        if sum(line.total for line in lines) < cents(self.row["minSubtotal"] or 0):
            return MINIMUM_NOT_MET
        if sum(line.quantity for line in covered) < (self.row["minQuantity"] or 0):
            return MINIMUM_NOT_MET
        return NOT_ELIGIBLE if self.row["firstOrderOnly"] and has_ordered else None

    def wants(self, lines: Sequence[Line]) -> Shares:
        """What it would take off each line it covers."""
        covered = self.covered(lines)
        match self.benefit:
            case "PERCENTAGE":
                part = Decimal(str(self.row["benefitValue"])) / 100
                return {line.id: line.quantity * cents(line.price * part) for line in covered}
            case "FIXED_AMOUNT":
                return {line.id: line.total for line in covered}
            case "BXGY":
                return self._given_away(lines, covered)
        return {}

    def _given_away(self, lines: Sequence[Line], covered: Sequence[Line]) -> Shares:
        """The cheapest pieces are free, or cheaper, once for every group of pieces bought."""
        buy, get = self.row["buyQuantity"], self.row["getQuantity"]
        bought = sum(line.quantity for line in covered)
        pool = [line for line in lines if line.product.id in self.rewards] if self.rewards else covered
        times = bought // (buy if self.rewards else buy + get)
        pieces = sorted((line.price, line.id) for line in pool for _ in range(line.quantity))
        part = Decimal(str(self.row["getDiscountPercent"])) / 100
        shares: Shares = {}
        for price, line in pieces[: times * get]:
            shares[line] = shares.get(line, NOTHING) + cents(price * part)
        return shares

    def limit(self) -> Decimal | None:
        """The most it takes off all lines together."""
        limits = [self.row["maxDiscountAmount"]]
        if self.benefit == "FIXED_AMOUNT":
            limits.append(self.row["benefitValue"])
        known = [cents(limit) for limit in limits if limit]
        return min(known) if known else None


@dataclass
class Applied:
    offer: Offer
    shares: Shares

    @property
    def amount(self) -> Decimal:
        return sum(self.shares.values(), NOTHING)


@dataclass
class NearMiss:
    """An automatic offer the cart almost earns, and the one thing it lacks."""

    offer: Offer
    amount: Decimal | None = None
    quantity: int | None = None
    rewards: list[Product] = field(default_factory=list)


@dataclass
class Verdict:
    applied: list[Applied] = field(default_factory=list)
    gifts: list[tuple[Offer, Product]] = field(default_factory=list)
    ships_free: list[Offer] = field(default_factory=list)
    near: list[NearMiss] = field(default_factory=list)
    refused: dict[str, str] = field(default_factory=dict)

    @property
    def discount(self) -> Decimal:
        return sum((entry.amount for entry in self.applied), NOTHING)

    def off_line(self, line: int) -> Decimal:
        return sum((entry.shares.get(line, NOTHING) for entry in self.applied), NOTHING)


@dataclass
class RecordedPromotions(Promotions):
    texts: dict[int, dict[str, Row]] = field(default_factory=dict)
    offers: list[Offer] = field(default_factory=list)
    on_product: Row = field(default_factory=dict)

    def __post_init__(self) -> None:
        seen = read("promotions")
        for locale, rows in seen["offers"].items():
            for row in rows:
                self.texts.setdefault(row["id"], {})[locale] = row
        self.on_product = seen["ofProduct"]
        self.offers = [self._offer(row["el"]) for row in self.texts.values()]
        self.rows = [offer.row for offer in self.offers]

    def _offer(self, row: Row) -> Offer:
        inside = (self.catalogue.with_descendants(category["id"]) for category in row["eligibleCategories"])
        return Offer(
            row=row,
            categories=frozenset().union(*inside),
            products=frozenset(product["id"] for product in row["eligibleProducts"]),
            rewards=tuple(sorted(product["id"] for product in row["rewardProducts"])),
        )

    def offer(self, code: str) -> Offer | None:
        return next((offer for offer in self.offers if offer.code == code.strip().upper()), None)

    def public(self, row: Row, locale: str) -> Row:
        return self.texts[row["id"]][locale]

    def of_product(self, product: Product, locale: str) -> list[Row]:
        return self.on_product[str(product.id)][locale]

    # The verdict on a cart

    def judge(self, lines: Sequence[Line], codes: Sequence[str], has_ordered: bool) -> Verdict:
        if not lines:
            return Verdict()
        # The newest offer first, as the platform reads them.
        automatic = [offer for offer in reversed(self.offers) if offer.code is None]
        named = [offer for code in codes if (offer := self.offer(code))]
        verdict = self._judged([*automatic, *named], lines, has_ordered)
        verdict.near = [near for near in verdict.near if self._keeps(near, [*automatic, *named], lines, has_ordered)]
        return verdict

    def _judged(self, candidates: Sequence[Offer], lines: Sequence[Line], has_ordered: bool) -> Verdict:
        verdict = Verdict()
        earned = []
        for offer in candidates:
            refusal = offer.refusal(lines, has_ordered)
            if refusal is None and offer.benefit == "FREE_SHIPPING":
                verdict.ships_free.append(offer)
            elif refusal is None and offer.benefit == "FREE_GIFT":
                gift = next((product for product in self._products(offer.rewards) if product.stock), None)
                if gift:
                    verdict.gifts.append((offer, gift))
                else:
                    refusal = GIFT_UNAVAILABLE
            elif refusal is None:
                if any(offer.wants(lines).values()):
                    earned.append(offer)
                else:
                    near = self._short_of_group(offer, lines)
                    refusal = MINIMUM_NOT_MET if near else NOT_APPLICABLE
                    verdict.near += [near] if near and offer.code is None else []
            elif refusal == MINIMUM_NOT_MET and offer.code is None:
                near = self._short_of_minimum(offer, lines)
                verdict.near += [near] if near else []
            if refusal and offer.code:
                verdict.refused[offer.code] = refusal
        self._settle(verdict, earned, lines)
        return verdict

    def _settle(self, verdict: Verdict, earned: list[Offer], lines: Sequence[Line]) -> None:
        """A code is used only when the cart costs less with it."""
        without = settled([offer for offer in earned if offer.code is None], lines)
        with_codes = settled(earned, lines)
        cheaper = sum(entry.amount for entry in with_codes) > sum(entry.amount for entry in without)
        verdict.applied = with_codes if cheaper else without
        used = {entry.offer.id for entry in verdict.applied}
        idle = [offer for offer in earned if offer.code and offer.id not in used]
        if any(offer.code is None for offer in verdict.ships_free):
            idle += [offer for offer in verdict.ships_free if offer.code]
        verdict.refused |= {offer.code: NOT_COMBINED for offer in idle if offer.code}

    def _products(self, numbers: Iterable[int]) -> list[Product]:
        return [self.catalogue.product(number) for number in numbers]

    # What the cart almost has

    @staticmethod
    def _short_of_minimum(offer: Offer, lines: Sequence[Line]) -> NearMiss | None:
        """Told only when one thing is missing: two make no single "add this much more"."""
        amount = cents(offer.row["minSubtotal"] or 0) - sum(line.total for line in lines)
        pieces = (offer.row["minQuantity"] or 0) - sum(line.quantity for line in offer.covered(lines))
        if amount > 0 >= pieces:
            return NearMiss(offer, amount=amount)
        return NearMiss(offer, quantity=pieces) if pieces > 0 >= amount else None

    def _short_of_group(self, offer: Offer, lines: Sequence[Line]) -> NearMiss | None:
        bought = sum(line.quantity for line in offer.covered(lines))
        if offer.benefit != "BXGY" or not bought:
            return None
        buy, get = offer.row["buyQuantity"], offer.row["getQuantity"]
        if not offer.rewards:
            return NearMiss(offer, quantity=buy + get - bought)
        if bought < buy:
            return NearMiss(offer, quantity=buy - bought)
        sold = [product for product in self._products(offer.rewards) if product.stock]
        return NearMiss(offer, quantity=1, rewards=sold) if sold else None

    def _keeps(self, near: NearMiss, candidates: Sequence[Offer], lines: Sequence[Line], has_ordered: bool) -> bool:
        """Whether the shopper who does as told gets the offer: a better one may hold every line it covers."""
        verdict = self._judged(candidates, _followed(near, lines), has_ordered)
        granted = {entry.offer.id for entry in verdict.applied} | {offer.id for offer in verdict.ships_free}
        return near.offer.id in granted | {offer.id for offer, _gift in verdict.gifts}


def _followed(near: NearMiss, lines: Sequence[Line]) -> list[Line]:
    """The cart once the shopper has added what the offer lacks: more of the cheapest line it counts."""
    if near.rewards:
        reward = min(near.rewards, key=lambda product: product.final_price)
        # After every other line, where the shopper's own would come.
        return [*lines, Line(2**63, reward, near.quantity or 1, cents(reward.final_price))]
    cheapest = min(near.offer.covered(lines), key=lambda line: line.price)
    missing = near.quantity or ceil((near.amount or NOTHING) / cheapest.price)
    more = Line(cheapest.id, cheapest.product, cheapest.quantity + missing, cheapest.price)
    return [more if line is cheapest else line for line in lines]


def _rank(offer: Offer) -> tuple[bool, bool, int]:
    """The combining ones first. Of two that are worth the same, the one without a code holds the line."""
    alone = not offer.row["stackable"]
    return alone, alone and offer.code is not None, offer.id


def settled(offers: Sequence[Offer], lines: Sequence[Line]) -> list[Applied]:
    """The offers that hold a line, with what each takes off which."""
    ranked = sorted(offers, key=_rank)
    split = _Split(ranked, lines)
    # From every offer's best case, one line at a time goes wherever the cart gets cheaper.
    starts = [split.start(holder) for holder in (None, *split.holders())]
    best = max((split.improved(start) for start in starts), key=split.total)
    shares = split.shares(best)
    return [Applied(offer, shares[place]) for place, offer in enumerate(ranked) if any(shares[place].values())]


class _Split:
    """The ways to give each line to one offer alone, or to the combining ones together."""

    def __init__(self, offers: Sequence[Offer], lines: Sequence[Line]) -> None:
        self.values = {line.id: line.total for line in lines}
        self.wants = [offer.wants(lines) for offer in offers]
        self.limits = [offer.limit() for offer in offers]
        self.shared = [place for place, offer in enumerate(offers) if offer.row["stackable"]]
        self.alone = [place for place, offer in enumerate(offers) if not offer.row["stackable"]]
        self.choices = {
            line: [place for place in self.alone if self.wants[place].get(line)] + [TOGETHER] for line in self.values
        }

    def holders(self) -> set[int]:
        return {holder for choices in self.choices.values() for holder in choices}

    def start(self, wanted: int | None) -> dict[int, int]:
        return {line: wanted if wanted in choices else choices[0] for line, choices in self.choices.items()}  # type: ignore[misc]

    def improved(self, holding: dict[int, int]) -> dict[int, int]:
        moved_one = True
        while moved_one:
            moved_one = False
            for line, choices in self.choices.items():
                for other in choices:
                    candidate = {**holding, line: other}
                    if self.total(candidate) > self.total(holding):
                        holding, moved_one = candidate, True
        return holding

    def total(self, holding: dict[int, int]) -> Decimal:
        return sum((sum(shares.values(), NOTHING) for shares in self.shares(holding)), NOTHING)

    def shares(self, holding: dict[int, int]) -> list[Shares]:
        left = dict(self.values)
        shares: list[Shares] = [{} for _ in self.wants]
        # Of the combining offers, those with a price of their own come before the amounts, which fill what is left.
        together = sorted(self.shared, key=lambda place: self.limits[place] is not None)
        for place in [*self.alone, *together]:
            holder = TOGETHER if place in self.shared else place
            room = {line: min(want, left[line]) for line, want in self.wants[place].items() if holding[line] == holder}
            shares[place] = _within(room, self.limits[place])
            for line, amount in shares[place].items():
                left[line] -= amount
        return shares


def _within(room: Shares, limit: Decimal | None) -> Shares:
    """`room`, or `limit` spread over it by what each line has room for, to the cent."""
    total = sum(room.values(), NOTHING)
    if limit is None or total <= limit:
        return room
    shares: Shares = {}
    given = seen = NOTHING
    for line, amount in room.items():
        seen += amount
        shares[line] = cents(limit * seen / total) - given
        given += shares[line]
    return shares
