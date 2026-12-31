"""A signed-in shopper's change of password."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_all_auth
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/account/password", tags=["allauth"])


@router.post("/change")
@all_auth_handler(forward_all_auth_flow)
async def change_password(ctx: Ctx) -> Any:
    body = await validated_body(ctx, allauth.PostAllauthAppV1AccountPasswordChangeBody)
    # The document gives this operation no 2xx: Django logs the account out on a password change
    # (ACCOUNT_LOGOUT_ON_PASSWORD_CHANGE) and answers 401.
    return await ask_all_auth(ctx, "/account/password/change", method="POST", body=body)
