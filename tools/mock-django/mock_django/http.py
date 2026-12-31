"""How the mock reads a request and writes an answer: the real API's camelCase, pagination and errors."""

import re
from collections.abc import Callable, Iterable, Sequence
from decimal import ROUND_HALF_UP, Decimal
from functools import partial
from typing import Any
from urllib.parse import urlencode

from fastapi import Request

Row = dict[str, Any]

DEFAULT_PAGE_SIZE = 12
MAX_PAGE_SIZE = 100


class ApiError(Exception):
    """An answer other than success, with the body Django would send."""

    def __init__(self, status: int, detail: str, code: str, **extra: Any) -> None:
        super().__init__(detail)
        self.status = status
        self.body: Row = {"detail": detail, "code": code, **extra}


def not_found(what: str = "Not found.") -> ApiError:
    return ApiError(404, what, "not_found")


def invalid(field: str, message: str, code: str = "invalid") -> ApiError:
    """Django's 400 for one refused field."""
    problem = {"message": message, "code": code}
    return ApiError(400, message, code, **{field: [message], "fields": {field: [problem]}})


def camel(name: str) -> str:
    """`price_min`, `priceMin` and `id_In` all name one parameter: the first two `priceMin`, the last `idIn`."""
    return re.sub(r"_([A-Za-z0-9])", lambda match: match.group(1).upper(), name)


class Params:
    """The query of a request. The storefront sends some names in camelCase and others in snake_case."""

    def __init__(self, request: Request) -> None:
        self._values = {camel(name): value for name, value in request.query_params.items() if value != ""}

    def text(self, name: str) -> str | None:
        return self._values.get(name)

    def number(self, name: str) -> float | None:
        value = self._values.get(name)
        try:
            return None if value is None else float(value)
        except ValueError:
            raise invalid(name, "A valid number is required.") from None

    def integer(self, name: str, default: int) -> int:
        value = self.number(name)
        return default if value is None else int(value)

    def flag(self, name: str) -> bool | None:
        value = self._values.get(name)
        return None if value is None else value.lower() in ("true", "1")

    def ids(self, name: str) -> list[int] | None:
        """Ids apart by a comma or, as in the product list's `category`, by an underscore."""
        value = self._values.get(name)
        return None if value is None else [int(part) for part in re.split(r"[,_]", value) if part.isdigit()]


def money(value: float) -> float:
    """Rounded to cents, half up, as Django rounds."""
    return float(Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def ordered(rows: Iterable[Row], ordering: str | None, default: str) -> list[Row]:
    """Sorts by a comma-separated list of fields; a tie is broken by id, so the order never depends on the run."""
    result = sorted(rows, key=lambda row: row["id"])
    for field in reversed((ordering or default).split(",")):
        result.sort(key=partial(_sortable, camel(field.lstrip("-"))), reverse=field.startswith("-"))
    return result


def _sortable(name: str, row: Row) -> Any:
    if name == "availabilityPriority":
        return row.get("stock", 0) > 0
    value = row.get(name)
    return (value is not None, value if value is not None else 0)


def paginated(request: Request, rows: Sequence[Row], page_size: int = DEFAULT_PAGE_SIZE) -> Row | list[Row]:
    """One page of `rows` in the API's envelope, or all of them for a reader that asks for no pages."""
    params = Params(request)
    if params.flag("pagination") is False:
        return list(rows)
    size = max(1, min(params.integer("pageSize", page_size), MAX_PAGE_SIZE))
    page = max(1, params.integer("page", 1))
    pages = max(1, -(-len(rows) // size))
    if page > pages:
        raise ApiError(404, "Invalid page.", "not_found")
    shown = list(rows[(page - 1) * size : page * size])

    def link(number: int) -> str | None:
        if not 1 <= number <= pages:
            return None
        query = {**dict(request.query_params), "page": number}
        return f"{str(request.url).split('?')[0]}?{urlencode(query)}"

    return {
        "links": {"next": link(page + 1), "previous": link(page - 1)},
        "count": len(rows),
        "totalPages": pages,
        "pageSize": size,
        "pageTotalResults": len(shown),
        "page": page,
        "results": shown,
    }


def find(rows: Iterable[Row], match: Callable[[Row], bool]) -> Row:
    """The first row that matches, or the API's 404."""
    for row in rows:
        if match(row):
            return row
    raise not_found()
