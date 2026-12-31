"""What the browser opens Django's notification socket with."""

from typing import Any

from fastapi import APIRouter

from app.core.auth import create_headers, require_all_auth_access_token, require_user_session
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.schemas import django
from app.settings import get_settings

router = APIRouter(prefix="/api/websocket", tags=["websocket"])


@router.get("/user/ticket")
async def create_ticket(ctx: Ctx) -> Any:
    """Mint a single-use WebSocket ticket.

    It stands in for the Knox access token in the socket's address: addresses are logged by proxies, CDNs and browser
    history, and the token lives for days. A ticket expires in 60 seconds and ends with its first use.
    """
    await require_user_session(ctx)
    access_token = await require_all_auth_access_token(ctx)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/websocket/ticket",
        method="POST",
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, django.CreateWebSocketTicketResponse)
