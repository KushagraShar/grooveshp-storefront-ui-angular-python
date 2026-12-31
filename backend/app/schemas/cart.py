"""The bodies of the cart routes that differ from Django's own."""

from typing import Annotated

from pydantic import Field

from app.schemas.base import Email, Uuid, WireModel


class CartClaimBody(WireModel):
    uuid: Uuid


class CheckoutReminderFormBody(WireModel):
    """Django's body without its `consentText`: this server adds the sentence the shopper agreed to."""

    email: Annotated[Email, Field(min_length=1, max_length=254)]
    consent: bool


class ReleaseReservationsBody(WireModel):
    reservationIds: Annotated[list[Annotated[int, Field(gt=0)]], Field(max_length=100)]
