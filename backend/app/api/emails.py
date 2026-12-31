"""The opt-out from marketing email, with the token of an emailed link.

POST only, like the Django endpoints behind it: the link opens a page whose button calls these, so a mail scanner that
prefetches it unsubscribes nobody. Django answers 200 with no body and the opt-out is idempotent. A 400
(`unsubscribe_token_invalid`) reaches the page with its status, so it can say the link is invalid.
"""

from urllib.parse import quote

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.validation import router_params
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/emails", tags=["emails"])


@router.post("/unsubscribe/{token}")
async def unsubscribe(ctx: Ctx) -> None:
    """Opt out of the kind of marketing email the link came from (the token's type)."""
    params = await router_params(ctx, django.UnsubscribeFromEmailOneClickPath)
    url = f"{get_settings().api_base_url}/emails/unsubscribe/{quote(params['token'], safe='')}"
    await backend_fetch(ctx)(url, method="POST")


@router.post("/unsubscribe/{token}/all")
async def unsubscribe_from_all(ctx: Ctx) -> None:
    """Opt out of EVERY marketing email of the store (Django also ends the account's newsletter subscriptions)."""
    params = await router_params(ctx, django.UnsubscribeFromAllMarketingEmailPath)
    url = f"{get_settings().api_base_url}/emails/unsubscribe/{quote(params['token'], safe='')}/all"
    await backend_fetch(ctx)(url, method="POST")
