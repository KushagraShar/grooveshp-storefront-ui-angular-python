"""The checkout reminder a guest may ask for on their cart."""

from fastapi import APIRouter

from app.core.auth import create_headers
from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_identity_headers
from app.core.context import Ctx
from app.core.locale import request_locale
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.cart import CheckoutReminderFormBody
from app.settings import get_settings
from app.shared.i18n.checkout_reminder_consent import checkout_reminder_consent_text

router = APIRouter(prefix="/api/cart/checkout-reminder")


@router.post("")
async def request_reminder(ctx: Ctx) -> None:
    """Keep the guest's address and consent on the session's cart (204 whatever the address).

    The browser sends the address and the ticked box; the consent SENTENCE is added here, in the request's language,
    from the module the box's label is made of: a record the client composed would prove nothing. Django records the
    visitor's IP and user agent with the consent and throttles by them, so `create_headers` sends the visitor's own.
    """
    require_store_feature(ctx, "cart")
    body = await validated_body(ctx, CheckoutReminderFormBody)
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/checkout-reminder",
        method="POST",
        headers={**create_headers(ctx), **await get_cart_identity_headers(ctx)},
        body={**body, "consentText": checkout_reminder_consent_text(request_locale(ctx))},
    )


@router.delete("")
async def cancel_reminder(ctx: Ctx) -> None:
    """The guest unticked the box: Django deletes the address and the consent (204 also when it held none)."""
    require_store_feature(ctx, "cart")
    await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/checkout-reminder",
        method="DELETE",
        headers={**create_headers(ctx), **await get_cart_identity_headers(ctx)},
    )
