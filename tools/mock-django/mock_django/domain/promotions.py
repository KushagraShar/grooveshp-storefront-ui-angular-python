"""The store's offers: coupons and what the cart takes off by itself."""

from dataclasses import dataclass, field

from ..clock import FAR_FUTURE
from ..data import read_json
from ..http import Row, money
from .catalogue import Catalogue, Product


@dataclass
class Promotions:
    catalogue: Catalogue
    rows: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.rows = read_json("promotions.json")

    def by_code(self, code: str) -> Row | None:
        return next((row for row in self.rows if row["code"] == code.strip().upper()), None)

    def eligible(self, row: Row) -> list[Product]:
        if "category" not in row:
            return []
        inside = self.catalogue.with_descendants(row["category"])
        return [product for product in self.catalogue.products.values() if product.category in inside]

    def public(self, row: Row, locale: str) -> Row:
        products = self.eligible(row)
        category = self.catalogue.categories.get(row.get("category", 0))
        about = row[f"about{locale.capitalize()}"]
        return {
            "id": row["id"],
            "name": row[locale],
            "description": about,
            "trigger": "CODE" if row["code"] else "AUTOMATIC",
            "benefitType": row["benefit"],
            "benefitValue": float(row["value"]),
            "targetScope": row["scope"],
            "code": row["code"],
            "minSubtotal": row.get("minSubtotal"),
            "maxDiscountAmount": None,
            "minQuantity": None,
            "buyQuantity": row.get("buy"),
            "getQuantity": row.get("get"),
            "getDiscountPercent": 100.0,
            "excludeDiscountedProducts": False,
            "firstOrderOnly": False,
            "usageLimitPerCustomer": None,
            "stackable": True,
            "endsAt": FAR_FUTURE,
            "rewardProducts": [],
            "eligibleProducts": [self.reference(product, locale) for product in products],
            "eligibleProductCount": len(products),
            "eligibleCategories": [{"id": category["id"], "slug": category["slug"], "name": category[locale]}]
            if category
            else [],
        }

    def reference(self, product: Product, locale: str) -> Row:
        path = product.images()[0]
        return {"id": product.id, "name": product.names[locale], "slug": product.slug, "mainImagePath": path}

    def of_product(self, product: Product, locale: str) -> list[Row]:
        """The offers a product's page tells of: those on its category, and those on any order."""
        rows = []
        for row in self.rows:
            on_category = "category" in row
            if on_category and product not in self.eligible(row):
                continue
            no_price = {"price": None, "priorPrice": None, "announcedDiscountPercent": None, "pricePerUnit": None}
            standing = {"relation": "CATEGORY" if on_category else "ORDER", "standing": "TERMS", "validUntil": None}
            rows.append({**self.public(row, locale), **standing, **no_price})
        return rows

    def discount(self, row: Row, lines: list[tuple[Product, int]], subtotal: float) -> float:
        """What an offer takes off a cart; 0 when the cart does not reach its terms."""
        if subtotal < row.get("minSubtotal", 0) or not lines:
            return 0.0
        match row["benefit"]:
            case "PERCENTAGE":
                return money(subtotal * row["value"] / 100)
            case "FIXED_AMOUNT":
                return min(float(row["value"]), subtotal)
            case "BXGY":
                eligible = self.eligible(row)
                prices = [product.final_price for product, count in lines if product in eligible for _ in range(count)]
                free = len(prices) // (row["buy"] + row["get"]) * row["get"]
                return money(sum(sorted(prices)[:free]))
        return 0.0
