"""A list's descriptor as the question to put to Django: the query of the endpoint that answers it.

What Django is asked is also what the read is cached under, so two descriptors that come to one question share one
entry. The query is camelCase, as the generated schemas state it (`id_In` is how Django's parser spells `id__in`).
"""

from collections.abc import Callable, Iterable, Mapping
from typing import Any, Final

from app.builder.definitions import builder_definitions
from app.builder.settings_schema import parse_settings
from app.shared.constants.builder import DATA_MAX_PAGE_SIZE, DATA_MEDIA_MAX_IDS

type DjangoQuery = dict[str, Any]

_PRODUCT_ORDER_BY: Final = {
    "newest": "-createdAt",
    "mostViewed": "-viewCount",
    "mostLiked": "-likesCount",
    "topRated": "-reviewAverage",
    "discounted": "-announcedDiscountPercent",
    "priceAsc": "effectivePrice",
    "priceDesc": "-effectivePrice",
}
_BLOG_POST_ORDER_BY: Final = {"newest": "-publishedAt", "mostViewed": "-viewCount"}


def _parsed(source: str, descriptor: Any) -> Mapping[str, Any]:
    result = parse_settings(builder_definitions().descriptors[source], descriptor)
    if not result.success:
        raise ValueError(f"Not a list of {source}: {result.error_text()}")
    if result.value.get("mode") == "picked":
        raise ValueError("A hand-picked list is read by id, not by query")
    return result.value


def id_chunks(ids: Iterable[int], size: int) -> list[list[int]]:
    """The ids once each and sorted, in groups of at most `size`: the same set is the same questions."""
    ordered = sorted(set(ids))
    return [ordered[start : start + size] for start in range(0, len(ordered), size)]


def joined_ids(ids: Iterable[int], separator: str = ",") -> str:
    return separator.join(map(str, ids))


def id_queries(ids: Iterable[int]) -> list[DjangoQuery]:
    """Records by id."""
    return [{"id_In": joined_ids(chunk), "pageSize": len(chunk)} for chunk in id_chunks(ids, DATA_MAX_PAGE_SIZE)]


def media_queries(ids: Iterable[int]) -> list[DjangoQuery]:
    """Assets by id."""
    return [{"ids": joined_ids(chunk)} for chunk in id_chunks(ids, DATA_MEDIA_MAX_IDS)]


def _product_query(descriptor: Any) -> DjangoQuery:
    asked = _parsed("product", descriptor)
    ordering = _PRODUCT_ORDER_BY[asked["ordering"]]
    if asked.get("stock") == "inStockFirst":
        # The API takes a comma-separated ordering: the products on sale ahead of the rest, then the merchant's order.
        ordering = f"-availabilityPriority,{ordering}"
    query: DjangoQuery = {"pageSize": asked["limit"], "ordering": ordering}
    if asked.get("stock") == "inStockOnly":
        query["inStock"] = True
    if "categories" in asked:
        # Django's `category` filter takes ids joined by `_` and includes every descendant.
        query["category"] = joined_ids(sorted(set(asked["categories"])), "_")
    if asked["ordering"] == "discounted":
        # On offer by a markdown or a promotion of its own: a percentage off the whole order lowers every price.
        query |= {"minAnnouncedDiscountPercent": 1, "onOffer": True}
    return query


def _blog_post_query(descriptor: Any) -> DjangoQuery:
    asked = _parsed("blogPost", descriptor)
    query: DjangoQuery = {"pageSize": asked["limit"], "ordering": _BLOG_POST_ORDER_BY[asked["ordering"]]}
    return query | {name: asked[name] for name in ("category", "featured") if name in asked}


def _category_query(descriptor: Any) -> DjangoQuery:
    asked = _parsed("category", descriptor)
    where = {"isRoot": True} if asked["mode"] == "roots" else {"parent": asked["parent"]}
    return {**where, "pageSize": asked["limit"]}


def _blog_category_query(descriptor: Any) -> DjangoQuery:
    return {"pageSize": _parsed("blogCategory", descriptor)["limit"]}


# The query of each source whose endpoint takes one.
LIST_QUERIES: Final[dict[str, Callable[[Any], DjangoQuery]]] = {
    "product": _product_query,
    "blogPost": _blog_post_query,
    "category": _category_query,
    "blogCategory": _blog_category_query,
}


def promotion_limit(descriptor: Any) -> int:
    """How many offers a list keeps: the endpoint has no filter and no page size, it answers every live offer."""
    limit: int = _parsed("promotion", descriptor)["limit"]
    return limit
