"""Products, categories, brands, attributes, reviews, alerts and favourites."""

from fastapi import APIRouter, Request, Response

from ..clock import Scope, days_ago, uid
from ..context import Body, Caller, Query
from ..domain.catalogue import Catalogue, Product
from ..http import ApiError, Params, Row, not_found, ordered, paginated
from ..text import in_both

router = APIRouter()
ALERT_TOKEN = "demo-alert"


def _filtered(catalogue: Catalogue, params: Params) -> list[Product]:
    products = catalogue.matching(params.text("search"))
    if ids := params.ids("idIn"):
        products = [product for product in products if product.id in ids]
    if categories := params.ids("category"):
        inside = set().union(*(catalogue.with_descendants(number) for number in categories))
        products = [product for product in products if product.category in inside]
    if brands := params.ids("brand"):
        products = [product for product in products if product.brand in brands]
    if values := params.ids("attributeValueIn"):
        products = [product for product in products if set(values).intersection(catalogue.values_of(product))]
    if params.flag("inStock"):
        products = [product for product in products if product.stock > 0]
    if params.flag("onOffer"):
        products = [product for product in products if product.on_offer]
    least = params.number("minAnnouncedDiscountPercent")
    if least is not None:
        products = [product for product in products if product.discount >= least]
    lowest, highest = params.number("minEffectivePrice"), params.number("maxEffectivePrice")
    if lowest is not None:
        products = [product for product in products if product.final_price >= lowest]
    if highest is not None:
        products = [product for product in products if product.final_price <= highest]
    return products


@router.get("/product")
async def products(request: Request, caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    found = _filtered(catalogue, params)
    wanted, ordering = params.ids("idIn"), params.text("ordering")
    if wanted and not ordering:
        found.sort(key=lambda product: wanted.index(product.id))
    else:
        # By the whole record: a list may be ordered by its views and likes, and does not show them.
        records = ordered((catalogue.record(product) for product in found), ordering, catalogue.listed_by)
        found = [catalogue.products[record["id"]] for record in records]
    return paginated(request, [catalogue.card(product) for product in found])


# Categories


@router.get("/product/category")
async def categories(request: Request, caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    rows = [catalogue.category(number) for number in catalogue.categories]
    if ids := params.ids("idIn"):
        rows = [row for row in rows if row["id"] in ids]
    if params.flag("isRoot") or params.flag("parentIsnull"):
        rows = [row for row in rows if row["parent"] is None]
    if parent := params.number("parent"):
        rows = [row for row in rows if row["parent"] == parent]
    return paginated(request, ordered(rows, params.text("ordering"), "id"))


@router.get("/product/category/all")
async def all_categories(caller: Caller):
    return [caller.state.catalogue.category(number) for number in caller.state.catalogue.categories]


@router.get("/product/category/{number}")
async def category(number: int, caller: Caller):
    return caller.state.catalogue.category_detail(number)


# Brands and attributes


@router.get("/product/brand/all")
async def brands(caller: Caller):
    return [{"id": number, "name": name} for number, name in caller.state.catalogue.brands.items()]


def _attribute(catalogue: Catalogue, row: Row) -> Row:
    numbers = {value["id"] for value in row["values"]}
    uses = sum(bool(numbers.intersection(catalogue.values_of(product))) for product in catalogue.products.values())
    return {
        "id": row["id"],
        "uuid": uid(Scope.ATTRIBUTE, row["id"]),
        "translations": in_both("name", row),
        "active": True,
        "sortOrder": row.get("sortOrder", row["id"]),
        "valuesCount": len(numbers),
        "usageCount": uses,
        "createdAt": days_ago(300),
        "updatedAt": days_ago(300),
    }


def _value(catalogue: Catalogue, attribute: Row, row: Row, locale: str) -> Row:
    uses = sum(row["id"] in catalogue.values_of(product) for product in catalogue.products.values())
    return {
        "id": row["id"],
        "uuid": uid(Scope.ATTRIBUTE_VALUE, row["id"]),
        "attribute": attribute["id"],
        "attributeName": attribute[locale],
        "translations": in_both("value", row),
        "active": True,
        "sortOrder": row.get("sortOrder", row["id"]),
        "usageCount": uses,
        "createdAt": days_ago(300),
        "updatedAt": days_ago(300),
    }


@router.get("/product/attribute")
async def attributes(request: Request, caller: Caller):
    catalogue = caller.state.catalogue
    return paginated(request, [_attribute(catalogue, row) for row in catalogue.attributes])


@router.get("/product/attribute/value")
async def attribute_values(request: Request, caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    wanted = params.number("attribute")
    rows = [
        _value(catalogue, attribute, value, caller.locale)
        for attribute in catalogue.attributes
        if wanted in (None, attribute["id"])
        for value in attribute["values"]
    ]
    return paginated(request, rows)


# Favourites


@router.get("/product/favourite")
async def favourites(request: Request, caller: Caller):
    user, catalogue = caller.signed_in(), caller.state.catalogue
    mine = [row for row in catalogue.favourites if row["user"] == user]
    return paginated(request, [catalogue.favourite(row, caller.locale) for row in mine])


@router.post("/product/favourite", status_code=201)
async def add_favourite(body: Body, caller: Caller):
    user, catalogue = caller.signed_in(), caller.state.catalogue
    if any(row["user"] == user and row["product"] == body["product"] for row in catalogue.favourites):
        raise ApiError(400, "This product is already a favourite.", "unique")
    row = catalogue.add_favourite(user, body["product"])
    return {**row, "updatedAt": row["createdAt"], "uuid": uid(Scope.FAVOURITE, row["id"])}


@router.post("/product/favourite/favourites_by_products")
async def favourites_by_products(body: Body, caller: Caller):
    user = caller.signed_in()
    return [
        {"id": row["id"], "userId": user, "productId": row["product"], "createdAt": row["createdAt"]}
        for row in caller.state.catalogue.favourites
        if row["user"] == user and row["product"] in body["productIds"]
    ]


def _own_favourite(caller: Caller, number: int) -> Row:
    for row in caller.state.catalogue.favourites:
        if row["id"] == number and row["user"] == caller.signed_in():
            return row
    raise not_found("No ProductFavourite matches the given query.")


@router.get("/product/favourite/{number}")
async def favourite(number: int, caller: Caller):
    return caller.state.catalogue.favourite(_own_favourite(caller, number), caller.locale)


@router.delete("/product/favourite/{number}", status_code=204)
async def remove_favourite(number: int, caller: Caller):
    row = _own_favourite(caller, number)
    caller.state.catalogue.favourites.remove(row)
    caller.state.catalogue.product(row["product"]).likes -= 1


# Reviews


@router.get("/product/review")
async def reviews(request: Request, caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    rows = [row for row in catalogue.reviews if row["status"] == "TRUE"]
    if rate := params.number("rate"):
        rows = [row for row in rows if row["rate"] == rate]
    if least := params.number("minRate"):
        rows = [row for row in rows if row["rate"] >= least]
    return paginated(request, [catalogue.review(row) for row in ordered(rows, params.text("ordering"), "-createdAt")])


@router.post("/product/review", status_code=201)
async def write_review(body: Body, caller: Caller):
    catalogue = caller.state.catalogue
    return catalogue.review(catalogue.write_review(caller.signed_in(), body), caller.locale)


@router.get("/product/review/{number}")
async def review(number: int, caller: Caller):
    catalogue = caller.state.catalogue
    row = next((row for row in catalogue.reviews if row["id"] == number), None)
    if row is None:
        raise not_found("No ProductReview matches the given query.")
    return catalogue.review(row, caller.locale)


@router.put("/product/review/{number}")
@router.patch("/product/review/{number}")
async def edit_review(number: int, body: Body, caller: Caller):
    catalogue = caller.state.catalogue
    return catalogue.review(catalogue.write_review(caller.signed_in(), body, number), caller.locale)


@router.delete("/product/review/{number}", status_code=204)
async def delete_review(number: int, caller: Caller):
    catalogue = caller.state.catalogue
    catalogue.reviews.remove(catalogue.own_review(caller.signed_in(), number))


@router.get("/product/review/{product}/user_product_review")
async def own_review_of_product(product: int, caller: Caller):
    """The caller's review of a product; the number in the path is the product's."""
    user, catalogue = caller.signed_in(), caller.state.catalogue
    row = next((row for row in catalogue.reviews if row["user"] == user and row["product"] == product), None)
    if row is None:
        raise not_found("No ProductReview matches the given query.")
    return catalogue.review(row, caller.locale)


# Alerts


@router.get("/product/alert")
async def alerts(request: Request, caller: Caller, params: Query):
    user = caller.signed_in()
    rows = [row for row in caller.state.catalogue.alerts if row["user"] == user]
    if product := params.number("product"):
        rows = [row for row in rows if row["product"] == product]
    return paginated(request, rows)


@router.post("/product/alert", status_code=201)
async def add_alert(body: Body, caller: Caller, response: Response):
    """A signed-in user's alert stands at once; a guest's waits for the link that would be emailed to them."""
    alert = caller.state.catalogue.add_alert(body, caller.user)
    if caller.user is None:
        response.status_code = 202
        return {"detail": "Check your email to confirm the alert."}
    return alert


@router.delete("/product/alert/{number}", status_code=204)
async def remove_alert(number: int, caller: Caller):
    user, alerts = caller.signed_in(), caller.state.catalogue.alerts
    row = next((row for row in alerts if row["id"] == number and row["user"] == user), None)
    if row is None:
        raise not_found("No ProductAlert matches the given query.")
    alerts.remove(row)


@router.post("/product/alert/confirm/{token}")
async def confirm_alert(token: str):
    if token != ALERT_TOKEN:
        raise ApiError(400, "This link is not valid.", "invalid_token")
    return {"status": "confirmed", "kind": "restock"}


# One product


@router.get("/product/{number}")
async def product(number: int, caller: Caller):
    catalogue = caller.state.catalogue
    return catalogue.retrieve(catalogue.product(number), caller.locale)


@router.get("/product/{number}/images")
async def product_images(number: int, caller: Caller):
    catalogue = caller.state.catalogue
    return catalogue.gallery(catalogue.product(number))


@router.get("/product/{number}/variants")
async def product_variants(number: int, caller: Caller):
    catalogue = caller.state.catalogue
    return catalogue.variants(catalogue.product(number), caller.locale)


@router.get("/product/{number}/price-history")
async def product_price_history(number: int, caller: Caller):
    catalogue = caller.state.catalogue
    return catalogue.price_history(catalogue.product(number))


@router.get("/product/{number}/reviews")
async def product_reviews(number: int, request: Request, caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    catalogue.product(number)
    rows = catalogue.published_reviews(number)
    if rate := params.number("rate"):
        rows = [row for row in rows if row["rate"] == rate]
    return paginated(request, [catalogue.review(row) for row in ordered(rows, params.text("ordering"), "-createdAt")])


@router.post("/product/{number}/update_view_count", status_code=204)
async def count_view(number: int, caller: Caller):
    """Accepted and not counted: a page seen twice has to show the same number."""
    caller.state.catalogue.product(number)
