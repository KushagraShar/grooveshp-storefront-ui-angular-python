"""Sign-in with a password."""

from typing import Any

from fastapi import APIRouter

from app.core.all_auth_handler import all_auth_handler, ask_and_keep_session
from app.core.context import Ctx
from app.core.error import forward_all_auth_flow
from app.core.validation import validated_body
from app.schemas import allauth

router = APIRouter(prefix="/api/_allauth/app/v1/auth/login", tags=["allauth"])


@router.post("")
@all_auth_handler(forward_all_auth_flow)
async def login(ctx: Ctx) -> Any:
    ctx.log.set(auth={"method": "login"})
    body = await validated_body(ctx, allauth.PostAllauthAppV1AuthLoginBody)
    return await ask_and_keep_session(ctx, "/auth/login", allauth.PostAllauthAppV1AuthLoginResponse, body=body)
