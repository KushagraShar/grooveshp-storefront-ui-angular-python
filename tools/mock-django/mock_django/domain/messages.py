"""What the store sends: notifications, subscriptions and which kinds of email a user takes."""

from dataclasses import dataclass, field

from ..clock import FAR_FUTURE, Scope, days_ago, next_number, now, uid
from ..data import read_json
from ..http import Row, not_found
from ..text import LOCALES, in_both, merged
from .people import People


@dataclass
class Messages:
    people: People
    topics: list[Row] = field(default_factory=list)
    subscriptions: list[Row] = field(default_factory=list)
    notifications: list[Row] = field(default_factory=list)
    email_types: list[Row] = field(default_factory=list)
    chosen_email: dict[int, dict[str, bool]] = field(default_factory=dict)
    devices: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        seed = read_json("messages.json")
        self.topics = [_topic(row) for row in seed["topics"]]
        self.email_types = seed["emailTypes"]
        self.subscriptions = [{**row, "subscribedAt": days_ago(row["age"])} for row in seed["subscriptions"]]
        self.notifications = [_notification(row) for row in seed["notifications"]]
        device = {"id": 1, "user": 1, "family": "Firefox, Windows", "language": "el", "endpoint": ""}
        self.devices = [{**device, "created": days_ago(30), "lastDelivered": days_ago(2)}]

    # Notifications

    def notification(self, row: Row, with_details: bool = True) -> Row:
        """A user's copy of a notification, with the user and the notification or only their ids."""
        answer = {name: value for name, value in row.items() if name != "content"}
        if with_details:
            return {**answer, "user": self.people.details(row["user"]), "notification": row["content"]}
        return {**answer, "notification": row["content"]["id"]}

    def notifications_of(self, user: int) -> list[Row]:
        return [row for row in self.notifications if row["user"] == user]

    def mark(self, user: int, seen: bool, numbers: list[int] | None = None) -> None:
        for row in self.notifications_of(user):
            if numbers is None or row["id"] in numbers:
                row.update(seen=seen, seenAt=now() if seen else None)

    # Subscriptions

    def topic(self, number: int) -> Row:
        for topic in self.topics:
            if topic["id"] == number:
                return topic
        raise not_found("No SubscriptionTopic matches the given query.")

    def subscription(self, row: Row) -> Row:
        active = row["status"] != "UNSUBSCRIBED"
        return {
            "id": row["id"],
            "user": row["user"],
            "topic": row["topic"],
            "topicDetails": self.topic(row["topic"]),
            "status": row["status"],
            "subscribedAt": row["subscribedAt"],
            "unsubscribedAt": None if active else now(),
            "metadata": {},
            "createdAt": row["subscribedAt"],
            "updatedAt": row["subscribedAt"],
        }

    def subscribe(self, user: int, topic: int) -> Row:
        self.topic(topic)
        for row in self.subscriptions:
            if row["user"] == user and row["topic"] == topic:
                row["status"] = "ACTIVE"
                return row
        number = next_number(row["id"] for row in self.subscriptions)
        row = {"id": number, "user": user, "topic": topic, "status": "ACTIVE", "subscribedAt": now()}
        self.subscriptions.append(row)
        return row

    def own_subscription(self, user: int, number: int) -> Row:
        for row in self.subscriptions:
            if row["id"] == number and row["user"] == user:
                return row
        raise not_found("No UserSubscription matches the given query.")

    # Email

    def email_preferences(self, user: int, locale: str) -> Row:
        chosen = self.chosen_email.get(user, {})
        types = [
            {"key": row["key"], "title": row[locale], "enabled": chosen.get(row["key"], row["enabled"])}
            for row in self.email_types
        ]
        return {"types": types}

    def choose_email(self, user: int, choices: dict[str, bool]) -> None:
        self.chosen_email.setdefault(user, {}).update(choices)


def _topic(row: Row) -> Row:
    return {
        "id": row["id"],
        "translations": merged(in_both("name", row), in_both("description", row, "about")),
        "uuid": uid(Scope.TOPIC, row["id"]),
        "slug": row["slug"],
        "category": row["category"],
        "isActive": True,
        "isDefault": row["default"],
        "requiresConfirmation": row["confirm"],
        "subscriberCount": row["subscribers"],
    }


def _notification(row: Row) -> Row:
    at = days_ago(row["age"])
    content = {
        "id": row["id"],
        "translations": {locale: {"title": row[locale][0], "message": row[locale][1]} for locale in LOCALES},
        "link": row["link"],
        "kind": row["kind"],
        "category": row["category"],
        "priority": row["priority"],
        "notificationType": row["type"],
        "expiryDate": FAR_FUTURE,
        "createdAt": at,
        "updatedAt": at,
        "uuid": uid(Scope.NOTIFICATION, row["id"]),
    }
    seen = {"seen": row["seen"], "seenAt": at if row["seen"] else None}
    dates = {"createdAt": at, "updatedAt": at}
    return {
        "id": row["id"],
        "user": row["user"],
        "content": content,
        **seen,
        **dates,
        "uuid": uid(Scope.MESSAGE, row["id"]),
    }
