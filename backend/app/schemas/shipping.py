"""What the shipping routes take beside Django's generated schemas."""

from typing import Annotated, Any

from pydantic import BeforeValidator, Field

from app.schemas.base import MISSING, Opt, WireModel
from app.schemas.django import CompartmentSizeEnum


def _to_number(value: Any) -> Any:
    try:
        return int(value)
    except (TypeError, ValueError):
        return value


class AddressValidationBody(WireModel):
    address: Annotated[str, Field(min_length=3, max_length=500)]
    addressId: Opt[str] = MISSING
    language: Opt[Annotated[str, Field(min_length=2, max_length=2)]] = MISSING


class LockersQuery(WireModel):
    country: Opt[Annotated[str, Field(min_length=2, max_length=2)]] = MISSING
    # The compartment size the cart packs into. BOX NOW lists only the lockers with a compartment of that size, and
    # without one every locker.
    compartmentSize: Opt[Annotated[CompartmentSizeEnum, BeforeValidator(_to_number)]] = MISSING
