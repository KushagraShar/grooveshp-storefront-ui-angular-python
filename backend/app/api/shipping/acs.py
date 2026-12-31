"""The courier ACS's own endpoints."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas.django import ValidateAcsAddressResponse
from app.schemas.shipping import AddressValidationBody
from app.settings import get_settings

router = APIRouter(prefix="/api/shipping/acs")


@router.post("/address-validation")
async def validate_address(ctx: Ctx) -> Any:
    """Ask ACS about a typed address, for the checkout's "did you mean" under the street and postcode."""
    body = await validated_body(ctx, AddressValidationBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/shipping/acs/address-validation",
        method="POST",
        body=body,
        headers=create_headers(ctx),
    )
    return parse_data_as(response, ValidateAcsAddressResponse)
