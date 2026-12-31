"""Who the store is, where it delivers, and its pages."""

from dataclasses import dataclass, field
from typing import ClassVar

from mock_django.domain.blog import Blog
from mock_django.domain.shipping import Shipping
from mock_django.domain.store import Store
from mock_django.http import ApiError, Row, not_found
from mock_django.text import LOCALES

from .recording import read

LOGOS = ("logoLightUrl", "logoDarkUrl", "faviconUrl")


@dataclass
class RecordedStore(Store):
    """One store, at whatever address it is asked for: the address is its own."""

    tenant_row: Row = field(default_factory=dict)

    def __post_init__(self) -> None:
        seen = read("store")
        self.tenant_row = seen["tenant"]
        self.legal_identity = seen["legalIdentity"]
        self.settings = seen["settings"]
        self.pages = seen["pages"]

    def known_host(self, host: str) -> str:
        return host

    def tenant(self, host: str) -> Row:
        # Of a logo the recording knows the platform's address; the storefront serves the file itself.
        files = {name: self.tenant_row[name].partition("/img/")[2] for name in LOGOS}
        scheme = "http" if host == "localhost" else "https"
        logos = {name: f"{scheme}://{host}/img/{file}" for name, file in files.items()}
        return {**self.tenant_row, **logos, "primaryDomain": host, "apiDomain": "", "staticDomain": ""}


@dataclass
class RecordedShipping(Shipping):
    recorded: Row = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.recorded = seen = read("delivery")
        self.free_from = seen["freeShipping"]["minThreshold"]
        self.services = [
            {
                "provider": row["providerCode"],
                "name": row["providerName"],
                "kind": row["kind"],
                "price": row["price"],
                "priority": row["priority"],
                "countries": [row["countryCode"]],
                "maxWeightGrams": row["maxWeightGrams"],
                "days": [row["deliveryDaysMin"], row["deliveryDaysMax"]],
            }
            for row in seen["options"]
        ]
        self.pay_ways = seen["payWays"]
        served = [f"{row['provider']}:{row['kind']}" for row in self.services]
        self.pay_way_services = {row["id"]: served for row in self.pay_ways}
        self.countries = seen["countries"]
        self.shippable = set(seen["shippable"])
        self.regions = seen["regions"]

    def estimate(self, value: float, in_stock: bool = True) -> Row:
        """The store promises no day."""
        return {**super().estimate(value, in_stock), "estimatedDelivery": None, "estimatedDeliveryValidUntil": None}


@dataclass
class RecordedPages:
    """What the page builder has published."""

    seen: Row = field(default_factory=lambda: read("pages"))
    assets: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        shown = self.seen["pictures"]
        self.assets = [
            {**row, "alt": {locale: shown[locale][place]["alt"] for locale in LOCALES}}
            for place, row in enumerate(shown["el"])
        ]

    def index(self, locale: str) -> Row:
        return self.seen["index"][locale]

    def published_page(self, name: str, locale: str) -> Row:
        if name not in self.seen["pages"]:
            raise ApiError(404, "This page is not published.", "page_not_published")
        return self.seen["pages"][name][locale]


@dataclass
class RecordedBlog(Blog):
    listed_by: ClassVar[str] = "-id"

    seen: Row = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.seen = seen = read("blog")
        self.categories = {row["id"]: row for row in seen["categories"]}
        self.tags = seen["tags"]
        self.authors = {row["id"]: row for row in seen["authors"]}
        self.posts = {row["id"]: self._post(row) for row in seen["cards"]}
        self.comments = [_comment(row) for row in seen["comments"]]

    def _post(self, card: Row) -> Row:
        """A post as the stand-in's logic reads it."""
        texts = self.seen["posts"][str(card["id"])]["translations"]
        parts = ("title", "subtitle", "body")
        return {
            **{locale: {part: texts[locale][part] for part in parts} for locale in card["translatedLocales"]},
            **{name: card[name] for name in ("id", "slug", "author", "category", "tags", "featured")},
            "only": card["translatedLocales"],
            "likes": card["likesCount"],
            # As good as its days: only which is newer than which is asked of it.
            "age": sum(other["publishedAt"] > card["publishedAt"] for other in self.seen["cards"]),
            "card": card,
        }

    def card(self, post: Row) -> Row:
        return {**post["card"], "likesCount": post["likes"], "commentsCount": self._count(post["id"])}

    def _count(self, post: int) -> int:
        return sum(row["post"] == post for row in self.visible_comments(None))

    def detail(self, post: Row, user: int | None) -> Row:
        number = post["id"]
        live = {"likesCount": post["likes"], "commentsCount": self._count(number)}
        return {**self.seen["posts"][str(number)], **live, "userHasLiked": (user, number) in self.liked_posts}

    def related(self, post: Row) -> list[Row]:
        return [self.posts[number] for number in self.seen["related"][str(post["id"])]]

    def category(self, number: int) -> Row:
        if number not in self.categories:
            raise not_found("No BlogCategory matches the given query.")
        return self.categories[number]

    def category_detail(self, number: int) -> Row:
        return self.seen["categoryDetails"][str(self.category(number)["id"])]

    def tag(self, row: Row) -> Row:
        return row

    def author(self, number: int) -> Row:
        if number not in self.authors:
            raise not_found("No BlogAuthor matches the given query.")
        return self.authors[number]

    def author_detail(self, number: int) -> Row:
        return self.seen["authorDetails"][str(self.author(number)["id"])]

    def visible_comments(self, user: int | None) -> list[Row]:
        """What a visitor writes here is read by nobody else: no one of the store looks it over."""
        return [row for row in self.comments if row.get("translations") or (user is not None and row["user"] == user)]


def _comment(row: Row) -> Row:
    copied = ("id", "post", "parent", "translations", "createdAt")
    writer = {"user": row["user"]["id"], "text": row["contentPreview"]}
    return {**{name: row[name] for name in copied}, **writer, "likes": row["likesCount"], "edited": row["isEdited"]}
