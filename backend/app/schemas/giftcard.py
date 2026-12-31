"""What the gift card routes take beside Django's generated schemas."""

from app.schemas.base import Uuid, WireModel
from app.schemas.django import CheckGiftCardBody


class GiftCardCheckBody(CheckGiftCardBody):
    """`forCart` is the storefront's own: which balance is asked. It is never sent to Django."""

    forCart: bool = False


class PurchaseStatusQuery(WireModel):
    uuid: Uuid
