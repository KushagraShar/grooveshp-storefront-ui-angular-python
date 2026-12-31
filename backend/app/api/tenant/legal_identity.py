"""The seller identity a storefront is required by law to publish."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.schemas.django import ApiV1TenantLegalIdentityRetrieveResponse
from app.settings import get_settings

router = APIRouter()


@router.get("/api/tenant/legal-identity")
@cached_route(
    name="tenantLegalIdentity",
    # Changes only when a merchant edits a setting, yet it is on every page.
    max_age=60 * 30,
    stale_max_age=60 * 60 * 4,
    key=lambda ctx: tenant_cache_key(ctx, "tenant:legal-identity"),
)
async def get_legal_identity(ctx: Ctx) -> Any:
    """Name, seat, contact, trade register and VAT number (Directive 2000/31/EC art. 5, Greek law 4919/2022 art. 22).

    Not part of the tenant's own resolve payload: that one is answered from Django's public schema, and this is data
    of the store's.
    """
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/tenant/legal-identity")
    return parse_data_as(response, ApiV1TenantLegalIdentityRetrieveResponse)
