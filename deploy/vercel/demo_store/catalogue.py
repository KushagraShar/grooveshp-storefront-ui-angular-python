"""The products of the demo store: the platform's own records, with the stock and likes that visitors change here."""

from dataclasses import dataclass, field
from typing import ClassVar

from mock_django.domain.catalogue import Catalogue, Product
from mock_django.http import Row, not_found
from mock_django.text import LOCALES, folded

from .recording import read

FIRST_SEARCHES = 10


@dataclass
class RecordedProduct(Product):
    # The page's answer in each language.
    answers: dict[str, Row] = field(default_factory=dict)

    @property
    def final_price(self) -> float:
        return self.answers["el"]["finalPrice"]

    @property
    def on_offer(self) -> bool:
        return self.answers["el"]["offerKind"] is not None

    def price_per_unit(self) -> Row | None:
        return self.answers["el"]["pricePerUnit"]

    def images(self) -> list[str]:
        return self.answers["el"]["imagePaths"]


@dataclass
class RecordedCatalogue(Catalogue):
    listed_by: ClassVar[str] = "id"

    seen: Row = field(default_factory=dict)
    ranking: dict[int, int] = field(default_factory=dict)
    searches: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.seen = seen = read("catalogue")
        self.searches = read("store")["trending"]
        self.categories = {row["id"]: _named(row, "name") for row in seen["categories"]}
        self.brands = {row["id"]: row["name"] for row in seen["brands"]}
        self.products = {int(number): _product(answers) for number, answers in seen["products"].items()}
        self.ranking = {number: place for place, number in enumerate(seen["ranking"])}
        variant_axes = {
            value["attributeId"]
            for product in self.products.values()
            for value in product.answers["el"]["attributes"]
            if value["isVariant"]
        }
        self.attributes = [
            {
                **_named(attribute, "name"),
                "isVariant": attribute["id"] in variant_axes,
                "schemaProperty": "",
                "values": [_named(row, "value") for row in seen["values"] if row["attribute"] == attribute["id"]],
            }
            for attribute in seen["attributes"]
        ]
        self.reviews = [{**row, "user": row["user"]["id"], "notifyOnAnswer": False} for row in seen["reviews"]]
        self.favourites = [
            {**row, "id": number, "user": account["profile"]["id"]}
            for account in read("accounts").values()
            for number, row in enumerate(reversed(account["favourites"]), start=1)
        ]

    # Records

    def category(self, number: int) -> Row:
        if number not in self.categories:
            raise not_found("No ProductCategory matches the given query.")
        return self.categories[number]["record"]

    def record(self, product: Product, locale: str = "el") -> Row:
        return {**self._answer(product, locale), "stock": product.stock, "likesCount": product.likes}

    def retrieve(self, product: Product, locale: str) -> Row:
        return self.record(product, locale)

    @staticmethod
    def _answer(product: Product, locale: str) -> Row:
        assert isinstance(product, RecordedProduct)
        return product.answers[locale]

    def values_of(self, product: Product) -> list[int]:
        return product.values

    def variants(self, product: Product, locale: str) -> Row:
        found = self.seen["variants"][str(product.id)][locale]
        rows = [{**row, "stock": self.products[row["id"]].stock} for row in found["variants"]]
        return {**found, "variants": rows}

    def gallery(self, product: Product) -> list[Row]:
        return self.seen["images"][str(product.id)]

    def price_history(self, product: Product) -> Row:
        return self.seen["priceHistory"][str(product.id)]

    # Finding

    def relevance(self, product: Product) -> tuple[int, int]:
        return (self.ranking.get(product.id, len(self.ranking)), product.id)

    def trending(self, locale: str) -> list[Row]:
        return self.searches[:FIRST_SEARCHES]

    def _words(self, product: Product) -> str:
        values = (value["value"] for locale in LOCALES for value in self._answer(product, locale)["attributes"])
        return f"{super()._words(product)} {folded(' '.join(values))}"

    def recommended(self, seeds: list[int], excluded: list[int], limit: int, locale: str) -> list[Row]:
        """The platform's own choice beside one product; beside several, the stand-in's."""
        chosen = self.seen["recommended"].get(str(seeds[0]), []) if len(seeds) == 1 else []
        items = [
            # The platform does not say on a suggestion that it is on offer.
            {
                "product": {**self.record(self.products[row["product"]], locale), "offerKind": None},
                "reason": row["reason"],
            }
            for row in chosen
            if row["product"] not in excluded and self.products[row["product"]].stock
        ]
        return items[:limit] or super().recommended(seeds, excluded, limit, locale)


def _named(record: Row, name: str) -> Row:
    """A record as the stand-in's logic reads it: with its name in each language, and the record itself."""
    texts = {locale: record["translations"][locale][name] for locale in LOCALES}
    return {
        **texts,
        "id": record["id"],
        "sortOrder": record.get("sortOrder"),
        "parent": record.get("parent"),
        "slug": record.get("slug"),
        "record": record,
    }


def _product(answers: dict[str, Row]) -> RecordedProduct:
    row = answers["el"]
    texts = {locale: row["translations"][locale] for locale in LOCALES}
    return RecordedProduct(
        id=row["id"],
        slug=row["slug"],
        category=row["category"],
        brand=row["brand"],
        names={locale: texts[locale]["name"] for locale in LOCALES},
        abouts={locale: texts[locale]["description"] for locale in LOCALES},
        gross=row["priorPrice"] or row["finalPrice"],
        # The markdown on the product itself. What an offer takes off besides is counted in the cart.
        discount=row["announcedDiscountPercent"] or 0,
        stock=row["stock"],
        weight=round(row["weight"]["value"]) if row["weight"] else 0,
        views=row["viewCount"],
        likes=row["likesCount"],
        age=0,
        values=[value["attributeValueId"] for value in row["attributes"]],
        answers=answers,
    )
