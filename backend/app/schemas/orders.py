"""What the order routes take and forward beside Django's generated schemas."""

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.schemas.base import MISSING, Opt, Uuid, WireModel
from app.schemas.django import ErrorResponse, OrderCancelError, OrderCancelErrorDetail


class GuestOrderQuery(WireModel):
    """A guest proves an order is theirs with its unguessable uuid."""

    uuid: Opt[Uuid] = MISSING


class OrderLanguageQuery(WireModel):
    languageCode: Opt[str] = MISSING


class ShipmentLabelPath(WireModel):
    """Order ids are unsigned: a negative one would only be a 404 of Django's."""

    id: Annotated[str, StringConstraints(pattern=r"^[0-9]+$")]


class CancelRefusal(OrderCancelError):
    """The only 5xx of a cancel whose body reaches the browser is one that names its refusal."""

    error: OrderCancelErrorDetail


class PickupPointCheckUnavailable(ErrorResponse):
    """Django's 503 when a pickup point could not be checked against its carrier's catalogue.

    The point is not judged and the same order may be placed again shortly, so this body reaches the checkout, which
    says to try again.
    """

    code: Literal["pickup_point_check_unavailable"]


class VivaReturnQuery(WireModel):
    """What Viva appends to its return address: the transaction (`t`, absent on some failures) and the order code."""

    t: Opt[Annotated[str, Field(max_length=64)]] = MISSING
    s: Opt[Annotated[str, Field(max_length=64)]] = MISSING
