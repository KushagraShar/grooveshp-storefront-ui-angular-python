"""Where the store delivers, with whom and at what price, and the ways to pay."""

from dataclasses import dataclass, field

from ..clock import FAR_FUTURE, Scope, date_in, days_ago, uid
from ..data import read_json
from ..http import Row, find
from ..text import in_both

CURRENCY = "EUR"
# The smallest BOX NOW compartment that takes a parcel of up to so many grams.
COMPARTMENTS = ((1, 2_000), (2, 8_000), (3, 20_000))


@dataclass
class Shipping:
    free_from: float = 0
    services: list[Row] = field(default_factory=list)
    pay_ways: list[Row] = field(default_factory=list)
    pay_way_services: dict[int, list[str]] = field(default_factory=dict)
    countries: list[Row] = field(default_factory=list)
    shippable: set[str] = field(default_factory=set)
    regions: list[Row] = field(default_factory=list)
    lockers: list[Row] = field(default_factory=list)
    stations: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        delivery = read_json("delivery.json")
        self.free_from = float(delivery["freeFrom"])
        self.services = delivery["services"]
        self.pay_ways = [_pay_way(row) for row in delivery["payWays"]]
        self.pay_way_services = {row["id"]: row["services"] for row in delivery["payWays"]}
        places = read_json("geography.json")
        self.countries = [_country(number, row) for number, row in enumerate(places["countries"], start=1)]
        self.shippable = {row["alpha2"] for row in places["countries"] if row.get("shippable", True)}
        self.regions = [_region(number, row) for number, row in enumerate(places["regions"], start=1)]
        self.lockers = [_locker(row) for row in places["lockers"]]
        self.stations = [_station(row) for row in places["stations"]]

    def service(self, provider: str, kind: str) -> Row:
        return find(self.services, lambda row: row["provider"] == provider and row["kind"] == kind)

    def pay_way(self, number: int) -> Row:
        return find(self.pay_ways, lambda row: row["id"] == number)

    def pay_ways_of(self, service: Row) -> list[Row]:
        name = f"{service['provider']}:{service['kind']}"
        return [row for row in self.pay_ways if name in self.pay_way_services[row["id"]]]

    def options(self, country: str, value: float, grams: int) -> list[Row]:
        """The services that reach a country, priced for a cart of this value and weight."""
        free = value >= self.free_from
        rows = [
            {
                "providerCode": service["provider"],
                "providerName": service["name"],
                "kind": service["kind"],
                "price": 0.0 if free else service["price"],
                "currency": CURRENCY,
                "liveMode": False,
                "priority": service["priority"],
                "countryCode": country,
                "maxWeightGrams": service["maxWeightGrams"],
                "exceedsMaxWeight": service["maxWeightGrams"] is not None and grams > service["maxWeightGrams"],
                "exceedsParcelSize": False,
                "deliveryDaysMin": service["days"][0],
                "deliveryDaysMax": service["days"][1],
                "logoPath": None,
                "metadata": {},
                "payWays": [{"id": way["id"], "key": way["key"]} for way in self.pay_ways_of(service)],
            }
            for service in self.services
            if country in service["countries"]
        ]
        return sorted(rows, key=lambda row: row["priority"])

    def policy(self) -> list[Row]:
        return [
            {
                "countryCode": country,
                "regionCodes": [],
                "excludedRegionCodes": [],
                "payWayKeys": [way["key"] for way in self.pay_ways_of(service)],
                "kind": service["kind"],
                "providerCode": service["provider"],
                "providerName": service["name"],
                "price": service["price"],
                "currency": CURRENCY,
                "freeShippingThreshold": self.free_from,
                "deliveryDaysMin": service["days"][0],
                "deliveryDaysMax": service["days"][1],
                "maxWeightGrams": service["maxWeightGrams"],
            }
            for service in self.services
            for country in service["countries"]
        ]

    def free_shipping_info(self, country: str | None) -> Row:
        providers = [
            {
                "providerCode": service["provider"],
                "providerName": service["name"],
                "kind": service["kind"],
                "threshold": self.free_from,
                "priority": service["priority"],
            }
            for service in self.services
            if country is None or country in service["countries"]
        ]
        thresholds = {"minThreshold": self.free_from, "maxThreshold": self.free_from}
        return {"providers": providers, **thresholds, "currency": CURRENCY, "countryCode": country}

    def estimate(self, value: float, in_stock: bool = True) -> Row:
        """The cheapest delivery in Greece, for a product's page or a cart whose shopper has not chosen yet."""
        cheapest = min(service["price"] for service in self.services)
        free = value >= self.free_from
        return {
            "countryCode": "GR",
            "price": 0.0 if free else cheapest,
            "currency": CURRENCY,
            "free": free,
            "freeShippingThreshold": self.free_from,
            "estimatedDelivery": date_in(3) if in_stock else None,
            "estimatedDeliveryValidUntil": FAR_FUTURE if in_stock else None,
        }


def compartment(grams: int) -> int | None:
    return next((size for size, most in COMPARTMENTS if grams <= most), None)


def _pay_way(row: Row) -> Row:
    texts = {
        locale: {
            "description": row[locale],
            "instructions": row[f"instructions{locale.capitalize()}"],
            "confirmationNote": "",
        }
        for locale in ("el", "en")
    }
    return {
        "translations": texts,
        "embeddedVideos": [],
        "id": row["id"],
        "key": row["key"],
        "active": True,
        "cost": float(row["cost"]),
        "freeThreshold": float(row["freeThreshold"]),
        "icon": None,
        "sortOrder": row["id"],
        "mainImagePath": "",
        "createdAt": days_ago(300),
        "updatedAt": days_ago(300),
        "uuid": uid(Scope.PAY_WAY, row["id"]),
        "iconFilename": "",
        "providerCode": row["provider"],
        "settlement": row["settlement"],
    }


def _country(number: int, row: Row) -> Row:
    copied = "alpha2 alpha3 isoCc phoneCode postalCodePattern postalCodeExample hasRegions".split()
    return {
        "translations": in_both("name", row),
        **{name: row[name] for name in copied},
        "phoneMetadata": row["phone"],
        "sortOrder": number,
        "createdAt": days_ago(400),
        "updatedAt": days_ago(400),
        "uuid": uid(Scope.COUNTRY, number),
        "mainImagePath": "",
    }


def _region(number: int, row: Row) -> Row:
    return {
        "translations": in_both("name", row),
        "alpha": row["alpha"],
        "country": "GR",
        "postcodePrefixes": row["prefixes"],
        "sortOrder": number,
        "createdAt": days_ago(400),
        "updatedAt": days_ago(400),
        "uuid": uid(Scope.REGION, number),
    }


def _locker(row: Row) -> Row:
    return {
        "id": row["id"],
        "externalId": row["externalId"],
        "type": "apm",
        "imageUrl": None,
        "lat": row["lat"],
        "lng": row["lng"],
        "title": row["name"],
        "name": row["name"],
        "addressLine1": row["address"],
        "addressLine2": "",
        "postalCode": row["postalCode"],
        "countryCode": "GR",
        "note": "",
        "compartmentSizes": row.get("sizes", [1, 2, 3]),
        "limitedAvailability": row.get("limited", False),
        "isActive": True,
        "lastSyncedAt": days_ago(0),
        "createdAt": days_ago(200),
        "updatedAt": days_ago(0),
        "uuid": uid(Scope.LOCKER, row["id"]),
    }


def _station(row: Row) -> Row:
    copied = "id externalId branchCode shopKind name city postalCode lat lng".split()
    return {
        **{name: row[name] for name in copied},
        "uuid": uid(Scope.STATION, row["id"]),
        "addressLine1": row["address"],
        "countryCode": "GR",
        "maxWeightKg": "10.00",
        "workingHours": row["hours"],
        "isActive": True,
        "lastSyncedAt": days_ago(0),
        "createdAt": days_ago(200),
        "updatedAt": days_ago(0),
        "addressLine2": "",
        "region": "",
        "phone": "+302100000000",
    }
