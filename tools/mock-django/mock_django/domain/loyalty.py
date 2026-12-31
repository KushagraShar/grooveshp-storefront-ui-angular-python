"""Points, tiers, the reading streak and gift cards."""

from dataclasses import dataclass, field

from ..clock import FAR_FUTURE, Scope, date_in, days_ago, next_number, now, uid
from ..data import read_json
from ..http import ApiError, Row, not_found
from ..text import in_both, merged

POINTS_PER_EURO = 1
POINTS_PER_EURO_OFF = 100
XP_PER_LEVEL = 100
STREAK_TARGET = 7
CURRENCY = "EUR"


@dataclass
class Loyalty:
    tiers: list[Row] = field(default_factory=list)
    transactions: list[Row] = field(default_factory=list)
    streaks: dict[int, Row] = field(default_factory=dict)
    gift_cards: list[Row] = field(default_factory=list)
    purchases: dict[str, Row] = field(default_factory=dict)
    withdrawals: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        seed = read_json("loyalty.json")
        self.tiers = [_tier(row) for row in seed["tiers"]]
        self.transactions = [
            {
                "id": row["id"],
                "user": row["user"],
                "points": row["points"],
                "transactionType": row["type"],
                "referenceOrder": row["order"],
                "description": row["description"],
                "createdAt": days_ago(row["age"]),
            }
            for row in seed["transactions"]
        ]
        self.streaks = {1: {"days": 4, "longest": 6, "readToday": False, "showBadge": True}}
        self.gift_cards = [_gift_card(row) for row in seed["giftCards"]]

    # Points

    def balance(self, user: int) -> int:
        return sum(row["points"] for row in self.transactions if row["user"] == user)

    def summary(self, user: int) -> Row:
        earned = sum(row["points"] for row in self.transactions if row["user"] == user and row["points"] > 0)
        level = 1 + earned // XP_PER_LEVEL
        reached = [tier for tier in self.tiers if tier["requiredLevel"] <= level]
        ahead = [tier for tier in self.tiers if tier["requiredLevel"] > level]
        return {
            "pointsBalance": self.balance(user),
            "totalXp": earned,
            "level": level,
            "tier": reached[-1] if reached else None,
            "pointsToNextTier": (ahead[0]["requiredLevel"] - 1) * XP_PER_LEVEL - earned if ahead else None,
            "streak": self.streak(user),
        }

    def multiplier(self, user: int | None) -> float:
        return self.summary(user)["tier"]["pointsMultiplier"] if user else 1.0

    def add_points(self, user: int, points: int, kind: str, description: str, order: int | None = None) -> None:
        number = next_number(row["id"] for row in self.transactions)
        details = {"referenceOrder": order, "description": description, "createdAt": now()}
        self.transactions.append({"id": number, "user": user, "points": points, "transactionType": kind, **details})

    def streak(self, user: int) -> Row:
        mine = self.streaks.setdefault(user, {"days": 0, "longest": 0, "readToday": False, "showBadge": True})
        completed = mine["days"] >= STREAK_TARGET
        badge = "Σταθερός αναγνώστης" if completed else None
        rules = {"graceUsed": 0, "target": STREAK_TARGET, "graceDays": 1, "points": 50}
        return {**mine, **rules, "completed": completed, "badge": badge}

    def read_today(self, user: int) -> Row:
        self.streak(user)
        mine = self.streaks[user]
        if not mine["readToday"]:
            mine.update(days=mine["days"] + 1, longest=max(mine["longest"], mine["days"] + 1), readToday=True)
        return self.streak(user)

    # Gift cards

    def gift_card(self, code: str) -> Row:
        for card in self.gift_cards:
            if card["code"] == code.strip().upper():
                return card
        raise ApiError(404, "This gift card does not exist.", "gift_card_not_found")

    def check(self, code: str) -> Row:
        card = self.gift_card(code)
        usable = card["balance"] > 0
        why = {} if usable else {"reason": "gift_card_no_balance", "detail": "This gift card has been used up."}
        brief = {name: card[name] for name in ("code", "balance", "expiresAt")}
        return {**brief, "currency": CURRENCY, "isRedeemable": usable, **why}

    def spend(self, code: str, amount: float, order: int) -> None:
        card = self.gift_card(code)
        card["balance"] = round(card["balance"] - amount, 2)
        number = len(card["transactions"]) + 1
        spent = {"id": card["id"] * 100 + number, "kind": "REDEEM", "amount": -amount, "order": order}
        card["transactions"].append({**spent, "createdAt": now()})

    def buy(self, body: Row, user: int | None) -> Row:
        number = next_number(row["id"] for row in self.purchases.values())
        purchase = {**body, "id": number, "uuid": uid(Scope.PURCHASE, number), "user": user, "status": "PENDING"}
        self.purchases[purchase["uuid"]] = purchase
        return purchase

    def settle(self, uuid: str) -> Row:
        """The hosted payment page has been paid: the card is issued."""
        purchase = self.purchase(uuid)
        if purchase["status"] == "PENDING":
            purchase["status"] = "COMPLETED"
            number = next_number(card["id"] for card in self.gift_cards)
            amount = float(purchase["amount"])
            texts = {"sender": purchase.get("senderName") or "", "message": purchase.get("message") or ""}
            row = {"id": number, "user": purchase["user"], "code": f"GIFT-NEW-{number:04d}", "initial": amount}
            self.gift_cards.append(_gift_card({**row, **texts, "balance": amount, "age": 0, "spent": []}))
        return purchase

    def purchase(self, uuid: str) -> Row:
        if uuid not in self.purchases:
            raise not_found("No GiftCardPurchase matches the given query.")
        return self.purchases[uuid]

    def withdrawal_offer(self, body: Row) -> Row:
        """Any purchase can be taken back in the mock, but for one whose email asks for the refusal."""
        if str(body.get("email", "")).startswith("late"):
            raise ApiError(400, "The withdrawal period has ended.", "withdrawal_not_allowed")
        return {"deadline": date_in(10), "amount": 50.0, "refundAmount": 50.0, "currency": CURRENCY}

    def withdraw(self, body: Row) -> Row:
        offer = self.withdrawal_offer(body)
        row = {
            "id": next_number(row["id"] for row in self.withdrawals),
            "purchaseId": 1,
            "fullName": body.get("fullName", ""),
            "email": body.get("email", ""),
            "reason": body.get("reason", ""),
            "status": "SUBMITTED",
            "statusDisplay": "Υποβλήθηκε",
            "submittedAt": now(),
            "refundAmount": offer["refundAmount"],
            "currency": CURRENCY,
        }
        self.withdrawals.append(row)
        return row


def _tier(row: Row) -> Row:
    return {
        "id": row["id"],
        "translations": merged(in_both("name", row), in_both("description", row, "about")),
        "requiredLevel": row["level"],
        "pointsMultiplier": row["multiplier"],
        "icon": None,
        "mainImagePath": "",
        "iconFilename": "",
    }


def _gift_card(row: Row) -> Row:
    issued = {"id": row["id"] * 100, "kind": "ISSUE", "amount": row["initial"], "order": None}
    history = [{**issued, "createdAt": days_ago(row["age"])}]
    for number, spent in enumerate(row["spent"], start=1):
        use = {"id": row["id"] * 100 + number, "kind": "REDEEM", "amount": -spent["amount"], "order": spent["order"]}
        history.append({**use, "createdAt": days_ago(spent["age"])})
    return {
        "id": row["id"],
        "user": row["user"],
        "uuid": uid(Scope.GIFT_CARD, row["id"]),
        "code": row["code"],
        "initialValue": float(row["initial"]),
        "balance": float(row["balance"]),
        "status": "ACTIVE",
        "onHold": False,
        "expiresAt": FAR_FUTURE,
        "recipientEmail": None,
        "recipientName": "",
        "senderName": row["sender"],
        "message": row["message"],
        "deliveredAt": days_ago(row["age"]),
        "transactions": history,
        "createdAt": days_ago(row["age"]),
    }
