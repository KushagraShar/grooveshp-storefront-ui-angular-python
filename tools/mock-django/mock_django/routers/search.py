"""Search over products and articles, and what else a visitor may like."""

from collections import Counter

from fastapi import APIRouter

from ..clock import Scope, uid
from ..context import Body, Caller, Query
from ..domain.catalogue import Catalogue, Product
from ..http import Params, Row, ordered

router = APIRouter()
DEFAULT_LIMIT = 10
SUGGESTIONS = 8
SORTS = {"-createdAt", "effectivePrice", "-effectivePrice", "-viewCount", "-likesCount"}


def _query_id(words: str) -> str:
    """The same for the same words, so that two runs log the same search."""
    return uid(Scope.SEARCH, sum(words.encode()) + 1)


def _narrowed(catalogue: Catalogue, products: list[Product], params: Params, without: str = "") -> list[Product]:
    """The products that pass every filter but the one named `without`, whose own choices it is asked for."""

    def chosen(name: str) -> list[int] | None:
        return None if name == without else params.ids(name)

    if scope := params.number("scopeCategory"):
        inside = catalogue.with_descendants(int(scope))
        products = [product for product in products if product.category in inside]
    if (categories := chosen("categories")) is not None:
        inside = set().union(*(catalogue.with_descendants(number) for number in categories))
        products = [product for product in products if product.category in inside]
    if (brands := chosen("brands")) is not None:
        products = [product for product in products if product.brand in brands]
    if (values := chosen("attributeValues")) is not None:
        products = [product for product in products if _has_values(catalogue, product, values)]
    ranges = {"price": "final_price", "likes": "likes", "views": "views"}
    for name, field in ranges.items():
        lowest = params.number(f"{name}Min") if name != without else None
        highest = params.number(f"{name}Max") if name != without else None
        products = [
            product
            for product in products
            if (lowest is None or getattr(product, field) >= lowest)
            and (highest is None or getattr(product, field) <= highest)
        ]
    if params.flag("inStock"):
        products = [product for product in products if product.stock > 0]
    if params.flag("onOffer"):
        products = [product for product in products if product.on_offer]
    return products


def _has_values(catalogue: Catalogue, product: Product, wanted: list[int]) -> bool:
    """One of the wanted values of every attribute that has any: red or blue, and leather."""
    own = set(catalogue.values_of(product))
    by_attribute: dict[int, set[int]] = {}
    for number in wanted:
        by_attribute.setdefault(catalogue.value_of(number)[0]["id"], set()).add(number)
    return all(own & values for values in by_attribute.values())


def _facets(catalogue: Catalogue, products: list[Product], params: Params) -> Row:
    """How many products each further choice would show."""
    categories = Counter(str(product.category) for product in _narrowed(catalogue, products, params, "categories"))
    brands = Counter(str(product.brand) for product in _narrowed(catalogue, products, params, "brands"))
    values = Counter(
        str(value)
        for product in _narrowed(catalogue, products, params, "attributeValues")
        for value in catalogue.values_of(product)
    )
    return {"category": dict(categories), "brand": dict(brands), "attributeValues": dict(values)}


def _stats(catalogue: Catalogue, products: list[Product], params: Params) -> Row:
    fields = {"effectivePrice": ("price", "final_price"), "likesCount": ("likes", "likes")}
    fields["viewCount"] = ("views", "views")
    stats = {}
    for name, (filter_name, field) in fields.items():
        numbers = [getattr(product, field) for product in _narrowed(catalogue, products, params, filter_name)]
        if numbers:
            stats[name] = {"min": float(min(numbers)), "max": float(max(numbers))}
    return stats


@router.get("/search/product")
async def search_products(caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    words = params.text("query") or ""
    matching = catalogue.matching(words)
    found = sorted(_narrowed(catalogue, matching, params), key=catalogue.relevance)
    rows = [catalogue.hit(product, caller.locale) for product in found]
    sort = params.text("sort")
    if sort in SORTS:
        rows = ordered(rows, sort, sort)
    limit, offset = params.integer("limit", DEFAULT_LIMIT), params.integer("offset", 0)
    return {
        "queryId": _query_id(words),
        "relaxedQuery": None,
        "limit": limit,
        "offset": offset,
        "estimatedTotalHits": len(rows),
        "results": rows[offset : offset + limit],
        "facetDistribution": _facets(catalogue, matching, params),
        "facetStats": _stats(catalogue, matching, params),
    }


@router.get("/search/blog/post")
async def search_posts(caller: Caller, params: Query):
    words = params.text("query") or ""
    posts = caller.state.blog.matching(words, caller.locale)
    limit, offset = params.integer("limit", DEFAULT_LIMIT), params.integer("offset", 0)
    results = [
        {
            "id": post["id"],
            "languageCode": caller.locale,
            **{name: post[caller.locale][name] for name in ("title", "subtitle", "body")},
            "master": post["id"],
            "slug": post["slug"],
            "mainImagePath": caller.state.blog.card(post)["mainImagePath"],
            "matchesPosition": None,
            "rankingScore": None,
            "formatted": None,
            "contentType": "blog_post",
        }
        for post in posts[offset : offset + limit]
    ]
    page = {"limit": limit, "offset": offset, "estimatedTotalHits": len(posts), "results": results}
    return {"queryId": _query_id(words), "relaxedQuery": None, **page}


@router.get("/search/trending")
async def trending(caller: Caller, params: Query):
    results = caller.state.catalogue.trending(caller.locale)
    kind = params.text("contentType") or "product"
    return {"windowHours": 168, "contentType": kind, "languageCode": caller.locale, "results": results}


@router.post("/search/click", status_code=202)
async def search_click():
    return {"detail": "Recorded."}


@router.get("/recommendations")
async def recommendations(caller: Caller, params: Query):
    catalogue = caller.state.catalogue
    seeds = [*(params.ids("seed") or []), *(params.ids("seeds") or [])]
    excluded = params.ids("exclude") or []
    items = catalogue.recommended(seeds, excluded, params.integer("limit", SUGGESTIONS), caller.locale)
    return {"surface": params.text("surface") or "pdp", "items": items}


@router.post("/recommendations/events", status_code=202)
async def recommendation_event(body: Body):
    return {"detail": "Recorded.", "impressionId": body.get("impressionId") or uid(Scope.IMPRESSION, 1)}
