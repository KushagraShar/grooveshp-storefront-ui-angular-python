"""Who has an account: their details, addresses, company and copies of their data."""

from dataclasses import dataclass, field
from typing import Any

from ..clock import FAR_FUTURE, Scope, days_ago, next_number, now, uid
from ..data import read_json
from ..http import Row, invalid, not_found
from ..media import UPLOADS

SOCIAL_LINKS = ("twitter", "linkedin", "facebook", "instagram", "website", "youtube", "github")
PROFILE_FIELDS = (
    *("firstName", "lastName", "username", "phone", "city", "zipcode", "address", "place", "country", "region"),
    *("birthDate", "bio", "languageCode", *SOCIAL_LINKS),
)
ADDRESS_FIELDS = (
    "title firstName lastName street streetNumber addressLine2 city zipcode floor locationType phone notes isMain "
    "country region"
).split()
BUSINESS_FIELDS = (
    "companyName vatId taxOffice activity billingStreet billingStreetNumber billingCity billingZipcode"
).split()


@dataclass
class User:
    id: int
    email: str
    username: str | None
    profile: Row = field(default_factory=dict)
    picture: str = ""
    language: str = "el"
    wholesale: bool = False

    @property
    def name(self) -> str:
        full = f"{self.profile.get('firstName', '')} {self.profile.get('lastName', '')}".strip()
        return full or self.username or self.email


@dataclass
class People:
    users: dict[int, User] = field(default_factory=dict)
    addresses: list[Row] = field(default_factory=list)
    business: dict[int, Row] = field(default_factory=dict)
    exports: list[Row] = field(default_factory=list)
    ships_to: set[str] = field(default_factory=lambda: {"GR", "CY"})

    def __post_init__(self) -> None:
        seed = read_json("people.json")
        self.users = {row["id"]: _user(row) for row in seed["users"]}
        self.addresses = [{**row, "createdAt": days_ago(200), "updatedAt": days_ago(200)} for row in seed["addresses"]]
        self.business = {row["user"]: _business(row, days_ago(90)) for row in seed["business"]}
        self.exports = [{"id": 1, "user": 1, "status": "ready", "fileSize": 48_213, "expiresAt": FAR_FUTURE}]
        self.exports[0]["createdAt"] = days_ago(1)

    def user(self, number: int) -> User:
        if number not in self.users:
            raise not_found("No UserAccount matches the given query.")
        return self.users[number]

    def by_email(self, email: str) -> User | None:
        return next((user for user in self.users.values() if user.email == email.strip().lower()), None)

    def add(self, email: str, language: str) -> User:
        number = next_number(self.users)
        user = User(id=number, email=email.strip().lower(), username=None, language=language)
        self.users[number] = user
        return user

    def public(self, number: int) -> Row:
        """What everybody may see of a user: a review's or a comment's author."""
        user = self.user(number)
        return {
            "id": user.id,
            "username": user.username,
            "firstName": user.profile.get("firstName", ""),
            "lastName": user.profile.get("lastName", ""),
            "mainImagePath": user.picture,
            "mainImageWidth": 400 if user.picture else None,
            "mainImageHeight": 400 if user.picture else None,
        }

    def details(self, number: int) -> Row:
        user = self.user(number)
        nullable = {"country": None, "region": None, "birthDate": None}
        texts = {name: "" for name in PROFILE_FIELDS if name not in nullable}
        return {
            **texts,
            **nullable,
            **user.profile,
            "pk": user.id,
            "id": user.id,
            "email": user.email,
            "username": user.username,
            "languageCode": user.language,
            "isActive": True,
            "isStaff": False,
            "isSuperuser": False,
            "createdAt": days_ago(400 - user.id),
            "updatedAt": days_ago(3),
            "uuid": uid(Scope.USER, user.id),
            "mainImagePath": user.picture,
        }

    def change(self, number: int, body: Row) -> Row:
        user = self.user(number)
        user.profile.update({name: body[name] for name in PROFILE_FIELDS if name in body})
        user.language = body.get("languageCode") or user.language
        if body.get("image"):
            user.picture = f"{UPLOADS}/users/{user.id}-new.jpg"
        elif "image" in body:
            user.picture = ""
        return self.details(number)

    def rename(self, number: int, username: str) -> None:
        if any(user.username == username and user.id != number for user in self.users.values()):
            raise invalid("username", "This username is already taken.", "username_taken")
        self.user(number).username = username

    # Addresses

    def addresses_of(self, user: int) -> list[Row]:
        mine = [self.address(row) for row in self.addresses if row["user"] == user]
        return sorted(mine, key=lambda row: (not row["isMain"], row["id"]))

    def own_address(self, user: int, number: int) -> Row:
        for row in self.addresses:
            if row["id"] == number and row["user"] == user:
                return row
        raise not_found("No UserAddress matches the given query.")

    def address(self, row: Row) -> Row:
        return {**row, "shippable": row["country"] in self.ships_to, "uuid": uid(Scope.ADDRESS, row["id"])}

    def save_address(self, user: int, body: Row, number: int | None = None) -> Row:
        if number is None:
            number = next_number(row["id"] for row in self.addresses)
            blank: Row = dict.fromkeys(ADDRESS_FIELDS, "") | {"isMain": False, "region": None}
            self.addresses.append({**blank, "id": number, "user": user, "createdAt": now()})
        row = self.own_address(user, number)
        row.update({name: body[name] for name in ADDRESS_FIELDS if name in body}, updatedAt=now())
        if row["isMain"] or len(self.addresses_of(user)) == 1:
            self.make_main(user, number)
        return self.address(row)

    def make_main(self, user: int, number: int) -> Row:
        chosen = self.own_address(user, number)
        for row in self.addresses:
            if row["user"] == user:
                row["isMain"] = row is chosen
        return self.address(chosen)

    # Company and data exports

    def save_business(self, user: int, body: Row) -> Row:
        """A company's details wait for the store's approval, whoever sends them."""
        details = {name: body.get(name, "") for name in BUSINESS_FIELDS}
        self.business[user] = _business({"user": user, "status": "PENDING", **details}, now())
        return self.business[user]

    def request_export(self, user: int) -> Row:
        number = next_number(row["id"] for row in self.exports)
        row = {"id": number, "user": user, "status": "pending", "fileSize": None, "expiresAt": None, "createdAt": now()}
        self.exports.append(row)
        return row


def _user(row: Row) -> User:
    profile: dict[str, Any] = {name: row[name] for name in PROFILE_FIELDS if name in row}
    return User(
        id=row["id"],
        email=row["email"],
        username=row["username"],
        profile=profile,
        picture=f"{UPLOADS}/users/{row['username']}.jpg" if row["firstName"] else "",
        language=row.get("languageCode", "el"),
        wholesale=row.get("wholesale", False),
    )


def _business(row: Row, at: str) -> Row:
    checked = row.get("viesStatus", "UNCHECKED") != "UNCHECKED"
    defaults = {"customerGroupName": None, "viesStatus": "UNCHECKED", "viesName": "", "rejectionReason": ""}
    dates = {"viesCheckedAt": at if checked else None, "createdAt": at, "updatedAt": at}
    company = {name: value for name, value in row.items() if name != "user"}
    return {**defaults, **company, "uuid": uid(Scope.BUSINESS, row["user"]), **dates}
