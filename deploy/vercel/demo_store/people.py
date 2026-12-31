"""Who has an account: the two demo accounts, the authors of reviews and comments, and whoever signs up."""

from dataclasses import dataclass, field
from typing import Any

from mock_django.clock import now
from mock_django.domain.identity import Account, AuthAnswer, Identity, Session, refused
from mock_django.domain.loyalty import Loyalty
from mock_django.domain.messages import Messages
from mock_django.domain.people import PROFILE_FIELDS, People, User
from mock_django.http import ApiError, Row
from mock_django.text import LOCALES

from .recording import read

XP_PER_LEVEL = 1000


@dataclass
class RecordedPeople(People):
    def __post_init__(self) -> None:
        accounts = read("accounts")
        blog = read("blog")
        authors = [row["user"] for row in (*read("catalogue")["reviews"], *blog["comments"])]
        authors += [row["user"] for row in blog["authorDetails"].values()]
        self.users = {row["id"]: _author(row) for row in authors}
        for account in accounts.values():
            user = _account(account["profile"])
            user.wholesale = account["company"] is not None
            self.users[user.id] = user
            self.addresses += [{**row, "user": user.id} for row in account["addresses"]]
            if account["company"]:
                self.business[user.id] = account["company"]
        self.ships_to = set(read("delivery")["shippable"])

    def save_business(self, user: int, body: Row) -> Row:
        """The shared wholesale account stays approved, whatever a visitor writes there."""
        approved = self.business.get(user, {}) if self.user(user).wholesale else {}
        kept = {name: approved[name] for name in ("status", "customerGroupName") if name in approved}
        self.business[user] = {**super().save_business(user, body), **kept}
        return self.business[user]


def _author(row: Row) -> User:
    """No one signs in as the author of a review: the address is made up, and has no password."""
    profile = {"firstName": row["firstName"], "lastName": row["lastName"]}
    return User(row["id"], f"author-{row['id']}@example.com", row["username"], profile, row["mainImagePath"])


def _account(row: Row) -> User:
    profile: dict[str, Any] = {name: row[name] for name in PROFILE_FIELDS if name in row}
    return User(row["id"], row["email"], row["username"], profile, row["mainImagePath"], row["languageCode"])


@dataclass
class RecordedIdentity(Identity):
    """Signing in without a mailbox behind it: what would need a code or a link from an e-mail is refused.

    The demo accounts are everybody's, so nobody may change how one signs in to them.
    """

    shared: set[int] = field(default_factory=set)

    def __post_init__(self) -> None:
        settings = read("store")["settings"]["values"]
        passwords = {
            settings["demoAccountEmail"]: settings["demoAccountPassword"],
            settings["demoAccountB2bEmail"]: settings["demoAccountB2bPassword"],
        }
        for user in self.people.users.values():
            address = {"email": user.email, "primary": True, "verified": True}
            self.accounts[user.id] = Account(password=passwords.get(user.email), emails=[address])
            if user.email in passwords:
                self.shared.add(user.id)

    def log_in(self, token: str | None, email: str, password: str) -> Row:
        user = self.people.by_email(email)
        if user is not None and self.accounts[user.id].password is None:
            email = ""
        return super().log_in(token, email, password)

    def sign_up(self, token: str | None, email: str, password: str | None, language: str) -> AuthAnswer:
        """A new account is signed in at once: the code that would confirm its address could not be sent."""
        if self.people.by_email(email):
            raise refused("email_taken", "A user is already registered with this email address.", "email")
        user = self.people.add(email, language)
        address = {"email": user.email, "primary": True, "verified": True}
        self.accounts[user.id] = Account(password=password, emails=[address])
        answer = self.sign_in(self.open(token), user, {"method": "password", "email": user.email})
        return AuthAnswer(**answer)

    @staticmethod
    def config() -> Row:
        """The store's own, without the ways that end in a mailbox, at a provider or at a key."""
        seen = read("store")["signIn"]
        return {
            **seen,
            "account": {**seen["account"], "login_by_code_enabled": False, "email_verification_by_code_enabled": False},
            "socialaccount": {"providers": []},
            "mfa": {**seen["mfa"], "passkey_login_enabled": False},
        }

    def google_sign_in(self, token: str | None) -> Row:
        raise refused("unsupported", "This store has no sign-in with Google.")

    def passkey_sign_in(self, token: str | None) -> Row:
        raise refused("unsupported", "This store keeps no security keys.")

    def check_code(self, code: str, param: str = "code") -> None:
        raise refused("incorrect_code", "Incorrect code.", param)

    def check_factor(self, user: User, code: str) -> str:
        raise refused("incorrect_code", "Incorrect code.", "code")

    def reset_user(self, token: str | None, key: str) -> User:
        raise refused("invalid_password_reset", "The password reset token was invalid.", "key")

    def add_key(self, user: User, name: str, passwordless: bool) -> Row:
        raise refused("unsupported", "This store keeps no security keys.")

    def change_password(self, user: User, current: str | None, new: str) -> None:
        self.refuse_shared(user)
        super().change_password(user, current, new)

    def require_fresh(self, session: Session, user: User) -> None:
        """Asked before every change to how an account signs in."""
        self.refuse_shared(user)

    def refuse_shared(self, user: User) -> None:
        if user.id in self.shared:
            detail = "This is the store's shared demo account: how it signs in cannot be changed."
            raise ApiError(403, detail, "demo_account_protected")


@dataclass
class RecordedMessages(Messages):
    def __post_init__(self) -> None:
        store = read("store")
        self.topics = store["topics"]
        self.email_types = [
            {**row, **{locale: store["emailTypes"][locale][place]["title"] for locale in LOCALES}}
            for place, row in enumerate(store["emailTypes"]["el"])
        ]
        for account in read("accounts").values():
            for row in account["notifications"]:
                self._add(account["profile"]["id"], row["notification"], row)

    def _add(self, user: int, content: Row, dates: Row) -> None:
        number = len(self.notifications) + 1
        copied = {name: dates[name] for name in ("seen", "seenAt", "createdAt", "updatedAt", "uuid")}
        self.notifications.append({**copied, "id": number, "user": user, "content": content})

    def tell_of_order(self, user: int, order: int) -> None:
        texts = {
            "el": {
                "title": f"Η παραγγελία #{order} καταχωρήθηκε",
                "message": "Ευχαριστούμε — λάβαμε την παραγγελία σου και θα σε κρατάμε ενήμερο καθώς προχωράει.",
            },
            "en": {
                "title": f"Order #{order} placed",
                "message": "Thanks — we've received your order and will keep you posted as it progresses.",
            },
        }
        at = {"createdAt": now(), "updatedAt": now()}
        kind = {"kind": "SUCCESS", "category": "ORDER", "notificationType": "order_created"}
        content = {**self.notifications[0]["content"], **at, **kind, "id": order, "translations": texts}
        content["link"] = f"/account/orders/{order}"
        self._add(user, content, {**at, "seen": False, "seenAt": None, "uuid": content["uuid"]})


@dataclass
class RecordedLoyalty(Loyalty):
    def __post_init__(self) -> None:
        self.tiers = read("store")["tiers"]
        for account in read("accounts").values():
            user = account["profile"]["id"]
            self.transactions += [{**row, "user": user} for row in account["transactions"]]
            self.gift_cards += [{**row, "user": user} for row in account["giftCards"]]

    def summary(self, user: int) -> Row:
        earned = sum(row["points"] for row in self.transactions if row["user"] == user and row["points"] > 0)
        level = 1 + earned // XP_PER_LEVEL
        reached = [tier for tier in self.tiers if tier["requiredLevel"] <= level]
        ahead = [tier for tier in self.tiers if tier["requiredLevel"] > level]
        missing = (ahead[0]["requiredLevel"] - 1) * XP_PER_LEVEL - earned if ahead else None
        return {
            "pointsBalance": self.balance(user),
            "totalXp": earned,
            "level": level,
            "tier": reached[-1] if reached else None,
            "pointsToNextTier": missing,
            # The store does not reward reading.
            "streak": None,
        }

    def multiplier(self, user: int | None) -> float:
        """The store has tiers, and gives all of them the same points."""
        return 1.0
