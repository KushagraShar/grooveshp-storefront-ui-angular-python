"""Products, categories, brands, attributes, reviews, alerts and favourites."""

from collections import Counter
from dataclasses import dataclass, field
from typing import Any, ClassVar

from ..clock import Scope, days_ago, next_number, now, uid
from ..data import read_json
from ..http import Row, invalid, money, not_found
from ..media import UPLOADS
from ..text import folded, in_both, merged
from .people import People

VAT_PERCENT = 24
LOW_STOCK = 5
IMAGE_SIZE = (1200, 1200)
IMAGES_PER_PRODUCT = 3
PRICE_DROP_DAYS = 14

TRENDING = {
    "el": [("ασύρματος φορτιστής", 42), ("ακουστικά", 31), ("power bank", 27), ("κάμερα", 12)],
    "en": [("wireless charger", 40), ("headphones", 29), ("power bank", 25), ("camera", 11)],
}

CARD_FIELDS = (
    "id translations embeddedVideos slug category brandName stock lowStockThreshold active finalPrice effectivePrice "
    "priorPrice announcedDiscountPercent pricePerUnit potentialPoints mainImagePath mainImageWidth mainImageHeight "
    "reviewAverage reviewCount createdAt updatedAt uuid"
).split()

HIT_FIELDS = (
    "id slug mainImagePath mainImageWidth mainImageHeight finalPrice price effectivePrice priorPrice "
    "announcedDiscountPercent pricePerUnit offerKind stock likesCount viewCount reviewAverage vatPercent brandName "
    "reviewCount createdAt lowStockThreshold"
).split()


@dataclass
class Product:
    """One product as the seed names it; what the API says of it is computed."""

    id: int
    slug: str
    category: int
    brand: int
    names: dict[str, str]
    abouts: dict[str, str]
    gross: float
    discount: int
    stock: int
    weight: int
    views: int
    likes: int
    age: int
    values: list[int]
    group: int | None = None
    net: tuple[float, str] | None = None

    @property
    def final_price(self) -> float:
        return money(self.gross * (100 - self.discount) / 100)

    @property
    def on_offer(self) -> bool:
        return self.discount > 0

    def price_per_unit(self) -> Row | None:
        if self.net is None:
            return None
        quantity, unit = self.net
        return {
            "amount": money(self.final_price / quantity),
            "priorAmount": money(self.gross / quantity) if self.discount else None,
            "per": unit,
            "quantity": quantity,
            "unit": unit,
        }

    def images(self) -> list[str]:
        return [f"{UPLOADS}/products/{self.slug}-{number}.jpg" for number in range(1, IMAGES_PER_PRODUCT + 1)]


@dataclass
class Catalogue:
    # What a listing is sorted by that asks for no order.
    listed_by: ClassVar[str] = "-createdAt"

    people: People
    categories: dict[int, Row] = field(default_factory=dict)
    brands: dict[int, str] = field(default_factory=dict)
    attributes: list[Row] = field(default_factory=list)
    groups: dict[str, Any] = field(default_factory=dict)
    products: dict[int, Product] = field(default_factory=dict)
    reviews: list[Row] = field(default_factory=list)
    alerts: list[Row] = field(default_factory=list)
    favourites: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        seed = read_json("catalogue.json")
        self.categories = {row["id"]: row for row in seed["categories"]}
        self.brands = {row["id"]: row["name"] for row in seed["brands"]}
        self.attributes = seed["attributes"]
        self.groups = seed["groups"]
        self.products = {row["id"]: _product(row) for row in seed["products"]}
        self.reviews = [self._seeded_review(number, row) for number, row in enumerate(seed["reviews"], start=1)]
        self.favourites = [
            {"id": number, "user": 1, "product": product, "createdAt": days_ago(number)}
            for number, product in enumerate((8, 15, 3), start=1)
        ]
        self.alerts = [self._alert(1, {"kind": "restock", "product": 16}, user=1)]

    def product(self, number: int) -> Product:
        if number not in self.products:
            raise not_found("No Product matches the given query.")
        return self.products[number]

    # Categories

    def with_descendants(self, number: int) -> set[int]:
        """A category and everything under it: a listing of the first shows the products of all."""
        below = [row["id"] for row in self.categories.values() if row["parent"] == number]
        return {number}.union(*(self.with_descendants(child) for child in below))

    def category(self, number: int) -> Row:
        if number not in self.categories:
            raise not_found("No ProductCategory matches the given query.")
        row = self.categories[number]
        inside = self.with_descendants(number)
        abouts = {locale: {"description": f"<p>{row[f'about{locale.capitalize()}']}</p>"} for locale in ("el", "en")}
        guide = {
            "el": "<h2>Πώς διαλέγω;</h2><p>Ξεκίνα από τη χρήση και κοίτα μετά τα χαρακτηριστικά στα φίλτρα.</p>",
            "en": "<h2>How do I choose?</h2><p>Start from the use and look at the features in the filters next.</p>",
        }
        texts = {
            locale: {"footerText": guide[locale], "seoTitle": "", "seoDescription": "", "seoKeywords": ""}
            for locale in ("el", "en")
        }
        return {
            "id": number,
            "translations": merged(in_both("name", row), abouts, texts),
            "embeddedVideos": [],
            "slug": row["slug"],
            "active": True,
            "parent": row["parent"],
            "level": 0 if row["parent"] is None else 1,
            "treeId": row["parent"] or number,
            "mainImagePath": f"{UPLOADS}/categories/{row['slug']}.jpg",
            "mainImageAlt": row["el"],
            "recursiveProductCount": sum(product.category in inside for product in self.products.values()),
            "createdAt": days_ago(400 - number),
            "updatedAt": days_ago(30),
            "uuid": uid(Scope.CATEGORY, number),
        }

    def category_detail(self, number: int) -> Row:
        children = [self.category(row["id"]) for row in self.categories.values() if row["parent"] == number]
        return {**self.category(number), "children": children}

    # Products

    def value_of(self, number: int) -> tuple[Row, Row]:
        """An attribute's value and the attribute it belongs to."""
        for attribute in self.attributes:
            for value in attribute["values"]:
                if value["id"] == number:
                    return attribute, value
        raise not_found("No AttributeValue matches the given query.")

    def values_of(self, product: Product) -> list[int]:
        """The product's own values, and the size that tells the products of its variant group apart."""
        sizes = self.groups.get(str(product.group), {}).get("sizes", {})
        return [*product.values, *([sizes[str(product.id)]] if str(product.id) in sizes else [])]

    def product_attributes(self, product: Product, locale: str) -> list[Row]:
        rows = []
        for number in self.values_of(product):
            attribute, value = self.value_of(number)
            rows.append(
                {
                    "id": product.id * 100 + number,
                    "attributeId": attribute["id"],
                    "attributeName": attribute[locale],
                    "isVariant": attribute["isVariant"],
                    "schemaProperty": attribute["schemaProperty"],
                    "attributeValueId": number,
                    "value": value[locale],
                    "createdAt": days_ago(product.age),
                }
            )
        return rows

    def published_reviews(self, product: int) -> list[Row]:
        return [review for review in self.reviews if review["product"] == product and review["status"] == "TRUE"]

    def record(self, product: Product, locale: str = "el") -> Row:
        """A product as `Product` serialises it; the narrower serializers take their fields from here."""
        net = money(product.gross / (1 + VAT_PERCENT / 100))
        rates = [review["rate"] for review in self.published_reviews(product.id)]
        images = product.images()
        about = {locale: {"description": _description(product.abouts[locale], locale)} for locale in ("el", "en")}
        blank = {"seoTitle": "", "seoDescription": "", "seoKeywords": "", "feedTitle": ""}
        group = self.groups.get(str(product.group))
        return {
            "id": product.id,
            "translations": merged(in_both("name", product.names), about, {"el": blank, "en": blank}),
            "embeddedVideos": [],
            "slug": product.slug,
            "gtin": f"52012345{product.id:05d}",
            "mpn": f"GS-{product.id:04d}",
            "category": product.category,
            "variantGroup": product.group,
            "variantGroupTitle": group[locale] if group else None,
            "brand": product.brand,
            "brandName": self.brands[product.brand],
            "price": net,
            "vat": 1,
            "vatPercent": VAT_PERCENT,
            "vatValue": money(product.gross - net),
            "finalPrice": product.final_price,
            "effectivePrice": product.final_price,
            "priorPrice": product.gross if product.discount else None,
            "announcedDiscountPercent": product.discount or None,
            "reductionStartedAt": days_ago(PRICE_DROP_DAYS) if product.discount else None,
            "offerKind": "MARKDOWN" if product.discount else None,
            "pricePerUnit": product.price_per_unit(),
            "potentialPoints": int(product.final_price),
            "viewCount": product.views,
            "stock": product.stock,
            "lowStockThreshold": LOW_STOCK,
            "active": True,
            "weight": {"unit": "g", "value": product.weight},
            "mainImagePath": images[0],
            "mainImageWidth": IMAGE_SIZE[0],
            "mainImageHeight": IMAGE_SIZE[1],
            "imagePaths": images,
            "reviewAverage": round(sum(rates) / len(rates), 1) if rates else 0,
            "reviewCount": len(rates),
            "likesCount": product.likes,
            "createdAt": days_ago(product.age),
            "updatedAt": days_ago(min(product.age, 2)),
            "uuid": uid(Scope.PRODUCT, product.id),
            "attributes": self.product_attributes(product, locale),
        }

    def retrieve(self, product: Product, locale: str) -> Row:
        rates = Counter(review["rate"] for review in self.published_reviews(product.id))
        return {
            **self.record(product, locale),
            "priceDropAlertsEnabled": True,
            "ratingDistribution": [{"rate": rate, "count": rates[rate]} for rate in range(10, 0, -1)],
            "productSafety": PRODUCT_SAFETY if product.brand == 1 else None,
        }

    def card(self, product: Product) -> Row:
        """A product of a list, without its texts for search engines."""
        record = self.record(product)
        texts = {locale: {name: words[name] for name in ("name", "description")} for locale, words in _texts(record)}
        return {**{name: record[name] for name in CARD_FIELDS}, "translations": texts}

    def hit(self, product: Product, locale: str) -> Row:
        """A product as the search index answers it."""
        record = self.record(product, locale)
        texts = record["translations"][locale]
        return {
            **{name: record[name] for name in HIT_FIELDS},
            "languageCode": locale,
            "name": texts["name"],
            "description": texts["description"],
            "master": product.id,
            "matchesPosition": None,
            "rankingScore": None,
            "formatted": None,
            "contentType": "product",
            "categoryName": self.categories[product.category][locale],
        }

    def relevance(self, product: Product) -> tuple[int, int]:
        """Where the search index lists a product when the visitor asks for no order: the most seen first."""
        return (-product.views, product.id)

    def trending(self, locale: str) -> list[Row]:
        return [{"query": query, "count": count} for query, count in TRENDING[locale]]

    def matching(self, words: str | None) -> list[Product]:
        """The products whose name, description, brand or category holds every word, in either language."""
        wanted = folded(words or "").split()
        return [product for product in self.products.values() if all(word in self._words(product) for word in wanted)]

    def _words(self, product: Product) -> str:
        category = self.categories[product.category]
        parent = self.categories.get(category["parent"] or 0, {"el": "", "en": ""})
        parts = [*product.names.values(), *product.abouts.values(), self.brands[product.brand]]
        return folded(" ".join([*parts, category["el"], category["en"], parent["el"], parent["en"]]))

    def variants(self, product: Product, locale: str) -> Row:
        if product.group is None:
            return {"axes": [], "variants": []}
        group = [other for other in self.products.values() if other.group == product.group]
        axis = next(row for row in self.attributes if row["id"] == self.groups[str(product.group)]["axis"])
        used = {number for other in group for number in self.values_of(other)}
        values = [{"id": value["id"], "value": value[locale]} for value in axis["values"] if value["id"] in used]
        rows = []
        for other in group:
            record = self.record(other, locale)
            attributes = [value for value in record["attributes"] if value["attributeId"] == axis["id"]]
            rows.append({**record, "discountPercent": other.discount, "attributeValues": attributes})
        schema_property = axis["schemaProperty"]
        return {
            "axes": [{"id": axis["id"], "name": axis[locale], "schemaProperty": schema_property, "values": values}],
            "variants": rows,
        }

    def gallery(self, product: Product) -> list[Row]:
        return [
            {
                "id": product.id * 10 + number,
                "uuid": uid(Scope.PRODUCT_IMAGE, product.id * 10 + number),
                "product": product.id,
                "image": f"http://127.0.0.1:8900/{path}",
                "altText": f"{product.names['el']}, εικόνα {number}",
                "isMain": number == 1,
                "sortOrder": number,
                "translations": {
                    "el": {"altText": f"{product.names['el']}, εικόνα {number}"},
                    "en": {"altText": f"{product.names['en']}, picture {number}"},
                },
                "mainImagePath": path,
                "mainImageWidth": IMAGE_SIZE[0],
                "mainImageHeight": IMAGE_SIZE[1],
                "createdAt": days_ago(product.age),
            }
            for number, path in enumerate(product.images(), start=1)
        ]

    def price_history(self, product: Product) -> Row:
        spells = [
            {"validFrom": days_ago(120), "validTo": days_ago(60), "price": money(product.gross * 1.05)},
            {"validFrom": days_ago(60), "validTo": days_ago(PRICE_DROP_DAYS), "price": product.gross},
            {"validFrom": days_ago(PRICE_DROP_DAYS), "validTo": None, "price": product.final_price},
        ]
        return {"currency": "EUR", "spells": spells}

    def recommended(self, seeds: list[int], excluded: list[int], limit: int, locale: str) -> list[Row]:
        """What can be bought near the seeds: first of their own category, then the most viewed."""
        near = {self.products[seed].category for seed in seeds if seed in self.products}
        left_out = {*seeds, *excluded}
        ranked = sorted(self.products.values(), key=lambda product: (product.category not in near, -product.views))
        items: list[Row] = []
        for product in ranked:
            if product.id in left_out or product.stock == 0 or len(items) == limit:
                continue
            strategy = "category" if product.category in near else "popular"
            reason = {"strategy": strategy, "relationType": None, "score": round(1 - len(items) / 20, 2)}
            items.append({"product": self.record(product, locale), "reason": reason})
        return items

    # Reviews

    def _seeded_review(self, number: int, row: Row) -> Row:
        answer = row.get("answer")
        return {
            "id": number,
            "product": row["product"],
            "user": row["user"],
            "rate": row["rate"],
            "status": "TRUE",
            "isVerifiedPurchase": row["verified"],
            "translations": in_both("comment", row),
            "answer": {
                "text": answer,
                "language": "el",
                "storeName": "GrooveShop Demo",
                "createdAt": days_ago(row["age"] - 1),
                "editedAt": None,
            }
            if answer
            else None,
            "createdAt": days_ago(row["age"]),
            "updatedAt": days_ago(row["age"]),
            "notifyOnAnswer": False,
        }

    def review(self, row: Row, detail_locale: str | None = None) -> Row:
        """A review for a list, or with the whole product for `ProductReviewDetail`."""
        product = self.product(row["product"])
        brief = {
            "id": product.id,
            "name": product.names["el"],
            "slug": product.slug,
            "mainImagePath": product.images()[0],
        }
        published = row["status"] == "TRUE"
        hidden = () if detail_locale else ("notifyOnAnswer",)
        return {
            **{name: value for name, value in row.items() if name not in hidden},
            "uuid": uid(Scope.REVIEW, row["id"]),
            "product": self.record(product, detail_locale) if detail_locale else brief,
            "user": self.people.public(row["user"]),
            "isPublished": published,
            "publishedAt": row["createdAt"] if published else None,
        }

    def write_review(self, user: int, body: Row, number: int | None = None) -> Row:
        """A new review, or an edited one; the store reads it before it is published, so it starts as `NEW`."""
        product = body.get("product")
        if number is None and any(row["user"] == user and row["product"] == product for row in self.reviews):
            raise invalid("product", "You have already reviewed this product.", "unique")
        if number is None:
            self.product(product or 0)
            number = next_number(row["id"] for row in self.reviews)
            fresh = {"id": number, "product": product, "user": user, "isVerifiedPurchase": True, "answer": None}
            self.reviews.append({**fresh, "createdAt": now(), "notifyOnAnswer": False, "translations": {}, "rate": 1})
        row = self.own_review(user, number)
        changes: Row = {key: body[key] for key in ("rate", "translations", "notifyOnAnswer") if key in body}
        row.update(changes, status="NEW", updatedAt=now())
        return row

    def own_review(self, user: int, number: int) -> Row:
        for row in self.reviews:
            if row["id"] == number and row["user"] == user:
                return row
        raise not_found("No ProductReview matches the given query.")

    # Alerts and favourites

    def _alert(self, number: int, body: Row, user: int | None) -> Row:
        return {
            "id": number,
            "uuid": uid(Scope.ALERT, number),
            "kind": body["kind"],
            "product": body["product"],
            "user": user,
            "email": body.get("email"),
            "targetPrice": body.get("targetPrice"),
            "isActive": True,
            "notifiedAt": None,
            "createdAt": now(),
            "updatedAt": now(),
        }

    def add_alert(self, body: Row, user: int | None) -> Row:
        self.product(body["product"])
        alert = self._alert(next_number(row["id"] for row in self.alerts), body, user)
        self.alerts.append(alert)
        return alert

    def favourite(self, row: Row, locale: str) -> Row:
        user = self.people.user(row["user"])
        return {
            "id": row["id"],
            "userId": user.id,
            "userUsername": user.username,
            "product": {**self.record(self.product(row["product"]), locale), "priceDropAlertsEnabled": True},
            "createdAt": row["createdAt"],
            "uuid": uid(Scope.FAVOURITE, row["id"]),
        }

    def add_favourite(self, user: int, product: int) -> Row:
        self.product(product).likes += 1
        number = next_number(row["id"] for row in self.favourites)
        row = {"id": number, "user": user, "product": product, "createdAt": now()}
        self.favourites.append(row)
        return row


def _product(row: Row) -> Product:
    texts: Row = {"names": {"el": row["el"], "en": row["en"]}, "abouts": {"el": row["aboutEl"], "en": row["aboutEn"]}}
    plain = "id slug category brand gross discount stock weight views likes age values group".split()
    net = tuple(row["net"]) if "net" in row else None
    return Product(**texts, **{name: row[name] for name in plain if name in row}, net=net)


def _texts(record: Row) -> list[tuple[str, Row]]:
    return list(record["translations"].items())


def _description(about: str, locale: str) -> str:
    """The merchant's rich text: a paragraph, a list and a question that opens."""
    if locale == "el":
        points = ["Εγγύηση δύο ετών", "Συσκευασία από ανακυκλωμένο χαρτί", "Οδηγίες στα ελληνικά"]
        question = ("Τι περιέχει η συσκευασία;", "Το προϊόν, οδηγίες και, όπου χρειάζεται, καλώδιο φόρτισης.")
    else:
        points = ["Two-year guarantee", "Recycled paper packaging", "Instructions in English"]
        question = ("What is in the box?", "The product, instructions and, where needed, a charging cable.")
    items = "".join(f"<li>{point}</li>" for point in points)
    opened = f'<details class="mce-accordion"><summary>{question[0]}</summary><p>{question[1]}</p></details>'
    return f"<p>{about}</p><ul>{items}</ul>{opened}"


PRODUCT_SAFETY: Row = {
    "manufacturer": {
        "name": "Volta Manufacturing Co.",
        "postalAddress": "12 Factory Road\n10001 Shenzhen, China",
        "email": "safety@volta.example",
        "website": "https://volta.example/safety",
    },
    "responsiblePerson": {
        "name": "Volta Europe GmbH",
        "postalAddress": "Hafenstraße 5\n20457 Hamburg, Germany",
        "email": "eu@volta.example",
        "website": None,
    },
    "translations": {
        "el": {"safetyInformation": "<p>Μην το βυθίζετε σε νερό.</p>"},
        "en": {"safetyInformation": "<p>Do not immerse in water.</p>"},
    },
}
