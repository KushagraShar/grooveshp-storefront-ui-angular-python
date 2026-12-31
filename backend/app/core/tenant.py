"""Which store a hostname names, by Django's `/tenant/resolve`, and a copy of the answer for a while.

- A copy is fresh for 5 minutes. While Django fails, or answers what this build cannot read, the copy it had goes on
  standing in, however old, and Django is asked again every 30 seconds. A 404 or a purge ends it.
- Negative answers are never kept, so arbitrary Host headers cannot fill the cache and a store created a moment ago
  resolves on the next request. One lookup per store is in flight at a time.
- The resolve payload carries `features`, and a switched feature must not wait out the 5 minutes. Django's purge
  reaches one process, so it writes an EPOCH to the shared storage; every process re-reads a store's at most every
  5 seconds and drops its copy when it moved. The epoch is part of every cache key built from the tenant config.
"""

import asyncio
import ipaddress
import time
from collections import OrderedDict
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Final, Literal

from app.core.exceptions import FetchError
from app.core.log import log
from app.core.parser import ResponseContractError, parse_data_as
from app.core.render_budget import outside_render_budget
from app.core.storage import cache_storage
from app.core.tenant_host import tenant_host_of
from app.schemas import django
from app.settings import get_settings

type TenantConfig = dict[str, Any]

_CACHE_TTL_S: Final = 5 * 60
_MAX_ENTRIES: Final = 1000
_STAND_IN_S: Final = 30
_EPOCH_CHECK_S: Final = 5
_NO_EPOCH: Final = "0.0"
_EPOCH_KEY: Final = "tenant-config-epoch"
_PLATFORM_EPOCH_KEY: Final = f"{_EPOCH_KEY}:*"


@dataclass(frozen=True, slots=True)
class TenantResult:
    """`not_found`: Django knows no such store. `error_5xx`: it failed, was not reached, or said what we cannot read."""

    type: Literal["ok", "not_found", "error_5xx"]
    config: TenantConfig | None = None


_NOT_FOUND: Final = TenantResult("not_found")

# The copies, oldest first, each with when it stops being fresh.
_copies: OrderedDict[str, tuple[TenantConfig, float]] = OrderedDict()
_lookups: dict[str, asyncio.Task[TenantResult]] = {}
_epochs: dict[str, tuple[str, float]] = {}


def _forget(domain: str) -> None:
    _copies.pop(domain, None)
    # What the lookup in flight brings is from before the purge.
    _lookups.pop(domain, None)


async def _sync_epoch(domain: str) -> None:
    """Re-read the store's epoch when the window is up, and drop its copy when it moved."""
    now = time.monotonic()
    known = _epochs.get(domain)
    if known is not None and now - known[1] < _EPOCH_CHECK_S:
        return
    # Claim the window first: requests that come meanwhile keep the value held.
    _epochs[domain] = (known[0] if known else _NO_EPOCH, now)
    storage = cache_storage()
    try:
        platform, store = await asyncio.gather(
            storage.get_item(_PLATFORM_EPOCH_KEY), storage.get_item(f"{_EPOCH_KEY}:{domain}")
        )
    except Exception as error:
        log.warn("tenant", "tenant epoch unreadable, keeping the cached configs", domain=domain, error=str(error))
        return
    value = f"{platform or 0}.{store or 0}"
    _epochs[domain] = (value, now)
    if known is not None and known[0] != value:
        _forget(domain)


def tenant_config_epoch(host: str) -> str:
    """The epoch this process holds for the store, from memory: the tenant middleware has synced it by now."""
    held = _epochs.get(tenant_host_of(host))
    return held[0] if held else _NO_EPOCH


async def invalidate_tenant_configs(host: str | None = None) -> None:
    """Make every process drop its copy of a store (of every store without one), and key what it renders next anew.

    Called BEFORE rendered pages are evicted, so a page rendered after the purge reads the new features.
    """
    domain = tenant_host_of(host) if host else None
    clear_tenant_cache(domain)
    epoch = str(int(time.time() * 1000))
    await cache_storage().set_item(f"{_EPOCH_KEY}:{domain}" if domain else _PLATFORM_EPOCH_KEY, epoch)


def _remember(domain: str, config: TenantConfig, ttl: float) -> None:
    _copies.pop(domain, None)
    while len(_copies) >= _MAX_ENTRIES:
        oldest, _ = _copies.popitem(last=False)
        _epochs.pop(oldest, None)
    _copies[domain] = (config, time.monotonic() + ttl)


def _is_ip_address(domain: str) -> bool:
    try:
        ipaddress.ip_address(domain.removeprefix("[").removesuffix("]"))
    except ValueError:
        return False
    return True


async def get_tenant_config(host: str) -> TenantResult:
    domain = tenant_host_of(host)
    # An address is never a store. The orchestrator's probes name one all day.
    if not domain or _is_ip_address(domain):
        return _NOT_FOUND
    if domain in _copies:
        await _sync_epoch(domain)
    copy = _copies.get(domain)
    if copy is not None and copy[1] > time.monotonic():
        return TenantResult("ok", copy[0])

    running = _lookups.get(domain)
    if running is None:
        running = asyncio.create_task(outside_render_budget(_look_up(domain)))
        _lookups[domain] = running
        running.add_done_callback(lambda task: _lookups.pop(domain, None) if _lookups.get(domain) is task else None)
    return await asyncio.shield(running)


async def _look_up(domain: str) -> TenantResult:
    """Ask Django for the store `domain` names. Its answer is kept unless a purge came meanwhile."""
    from app.core.backend_fetch import backend_fetch_for

    mine = _lookups.get(domain)

    def is_current() -> bool:
        return _lookups.get(domain) is mine

    try:
        answer = await backend_fetch_for(domain)(
            f"{get_settings().api_base_url}/tenant/resolve", query={"domain": domain}
        )
        config = parse_data_as(answer, django.TenantConfig)
    except ResponseContractError as error:
        # An answer we cannot read is a failure of ours, never a missing store: Django knows the domain.
        log.warn("tenant", "get_tenant_config: the answer failed validation", domain=domain, issues=error.issues)
        return _stand_in(domain)
    except FetchError as error:
        # Only an explicit 404 means "this domain is not a store". A failure without a status (a timeout, a refused
        # connection, Django restarting) once read as one, and the shop looked deleted for the length of a blip.
        if error.status == 404:
            log.warn("tenant", "get_tenant_config: no store is registered for this host", domain=domain)
            if is_current():
                _copies.pop(domain, None)
            return _NOT_FOUND
        log.warn(
            "tenant",
            "get_tenant_config: transient backend failure, not caching",
            domain=domain,
            status=error.status or "network-error",
        )
        return _stand_in(domain)
    if is_current():
        _remember(domain, config, _CACHE_TTL_S)
    await _sync_epoch(domain)
    return TenantResult("ok", config)


def _stand_in(domain: str) -> TenantResult:
    """What a failed lookup answers: the store's last copy. None is left when a purge came while Django was asked."""
    last = _copies.get(domain)
    if last is None:
        return TenantResult("error_5xx")
    _remember(domain, last[0], _STAND_IN_S)
    return TenantResult("ok", last[0])


def clear_tenant_cache(host: str | None = None) -> None:
    if host is None:
        _copies.clear()
        _lookups.clear()
        _epochs.clear()
        return
    domain = tenant_host_of(host)
    _forget(domain)
    _epochs.pop(domain, None)


def is_platform_tenant_config(tenant: Mapping[str, Any] | None) -> bool:
    """Whether the store IS the platform's own storefront: the flag of its row, never a comparison of hostnames.

    No tenant at all (probes, unknown hosts) counts as the platform, so those surfaces keep the bundled brand.
    """
    if not tenant or not tenant.get("primaryDomain"):
        return True
    return tenant.get("isPlatformStorefront") is True
