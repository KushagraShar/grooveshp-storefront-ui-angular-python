"""The signed-in customer's choices among the store's marketing emails ("Store emails")."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import validated_body
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/user/email-preferences", tags=["user"])


@router.get("")
async def get_email_preferences(ctx: Ctx) -> Any:
    """Each type the store sends, with whether the account's address still receives it.

    Django reads the address from the account, never from the request, and titles them in the request's language.
    """
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/user/email-preferences", headers=bearer(access_token)
    )
    return parse_data_as(response, django.GetEmailPreferencesResponse)


@router.patch("")
async def update_email_preferences(ctx: Ctx) -> Any:
    """Turn emails on or off; Django answers with the whole list, as the GET does.

    Turning one on lifts the opt-out that covers it, including one left by "stop all marketing emails" on the
    unsubscribe page; the other choices stand.
    """
    access_token = await require_all_auth_access_token(ctx)
    body = await validated_body(ctx, django.UpdateEmailPreferencesBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/user/email-preferences",
        method="PATCH",
        body=body,
        headers=bearer(access_token),
    )
    return parse_data_as(response, django.UpdateEmailPreferencesResponse)
