"""Every pickup point of a carrier in a country, for the checkout's map.

One list in the shape the picker reads, whatever the carrier's own: the map neither pages nor knows a provider. A new
carrier is one more entry of `_CARRIERS`.
"""

import math
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.error import HttpError
from app.core.parser import parse_data_as
from app.core.raw_query import raw_param
from app.core.validation import validated_query
from app.schemas.django import PaginatedAcsStationList, PaginatedBoxNowLockerList
from app.schemas.shipping import LockersQuery
from app.settings import get_settings

router = APIRouter()

type Row = dict[str, Any]

# The largest page Django's API serves.
_PAGE_SIZE = 100


def _to_number(value: str | float | None) -> float | None:
    """A decimal Django sent as text, as a number; None for none."""
    try:
        number = float(value) if value is not None else math.nan
    except ValueError:
        return None
    return number if math.isfinite(number) else None


def _acs_station(row: Row) -> Row:
    return {
        "externalId": row["externalId"],
        "branchCode": row.get("branchCode") or None,
        "shopKind": row["shopKind"],
        "name": row["name"],
        "addressLine1": row["addressLine1"],
        "city": row["city"],
        "postalCode": row["postalCode"],
        "countryCode": row["countryCode"],
        "lat": _to_number(row.get("lat")),
        "lng": _to_number(row.get("lng")),
        "workingHours": row.get("workingHours") or None,
        "maxWeightKg": _to_number(row.get("maxWeightKg")),
    }


def _boxnow_locker(row: Row) -> Row:
    return {
        "externalId": row["externalId"],
        # `title` is BOX NOW's public name for the locker, `name` its internal one.
        "name": row.get("title") or row["name"],
        **{
            name: row[name]
            for name in (
                "addressLine1",
                "addressLine2",
                "postalCode",
                "countryCode",
                "lat",
                "lng",
                "note",
                "limitedAvailability",
            )
        },
    }


@dataclass(frozen=True, slots=True)
class _Carrier:
    path: str
    page: Any
    to_point: Callable[[Row], Row]
    # Whether its lockers are listed by the compartment size a cart needs.
    sizes: bool = False


_CARRIERS = {
    "acs": _Carrier("/shipping/acs/stations", PaginatedAcsStationList, _acs_station),
    "boxnow": _Carrier("/shipping/boxnow/lockers", PaginatedBoxNowLockerList, _boxnow_locker, sizes=True),
}


async def _every_point(ctx: RequestContext, carrier: _Carrier, query: dict[str, Any]) -> list[Row]:
    """Walk the carrier's catalogue to its end.

    That is the page Django names as the last, or the first one that is not full, whichever comes first: a `totalPages`
    that cannot be right then cannot make it endless, and no fixed cap cuts the map short (one once left out a third
    of ACS's stations).
    """
    points: list[Row] = []
    page = 1
    while True:
        response = await backend_fetch(ctx)(
            f"{get_settings().api_base_url}{carrier.path}",
            query={"page": page, "pageSize": _PAGE_SIZE, **query},
            headers=create_headers(ctx),
        )
        listed = parse_data_as(response, carrier.page)
        rows = listed.get("results") or []
        points += [carrier.to_point(row) for row in rows]
        total_pages = listed.get("totalPages")
        if page >= (1 if total_pages is None else total_pages) or len(rows) < _PAGE_SIZE:
            return points
        page += 1


def _cache_key(ctx: RequestContext) -> str:
    country = (raw_param(ctx, "country") if "country" in ctx.query else "all").upper()
    size = raw_param(ctx, "compartmentSize") if "compartmentSize" in ctx.query else "any"
    return tenant_cache_key(ctx, f"{ctx.path_params['provider']}:{country}:{size}")


@router.get("/api/shipping/lockers/{provider}")
@cached_route(
    name="shipping.lockers",
    # Django syncs the catalogues once a day.
    max_age=60 * 60,
    stale_max_age=60 * 60 * 6,
    # `?refresh=1` makes a stale entry anew. It must not bypass the cache instead: a bypassed request writes nothing,
    # so the entry would stay as it was until it expires.
    should_invalidate_cache=lambda ctx: ctx.query.get("refresh") == "1",
    key=_cache_key,
)
async def list_lockers(ctx: Ctx) -> list[Row]:
    provider = ctx.path_params["provider"].lower()
    carrier = _CARRIERS.get(provider)
    if carrier is None:
        raise HttpError(404, status_text=f"No bulk-locker fetcher registered for provider '{provider}'")
    query = await validated_query(ctx, LockersQuery)
    country, size = query.get("country"), query.get("compartmentSize")
    filters = {"countryCode": country and country.upper(), **({"compartmentSize": size} if carrier.sizes else {})}
    points = await _every_point(ctx, carrier, filters)
    # An empty catalogue is one not synced yet, and storing it would leave the map blank for hours after the sync: an
    # error is never stored, and the picker offers a retry. A list of one size may be empty for real.
    if not points and size is None:
        raise HttpError(
            503,
            status_text=f"Bulk locker catalogue for provider '{provider}' is currently empty — refusing to cache.",
        )
    return points
