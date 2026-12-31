"""The contact form and its attachments."""

from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.error import HttpError
from app.core.parser import parse_data_as
from app.core.proxy import proxy_upload
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.django import CreateContactBody, CreateContactResponse
from app.settings import get_settings

router = APIRouter(prefix="/api/contact")


@router.post("")
async def send_message(ctx: Ctx) -> Any:
    """Send the form to the store the request is for: its inbox, its rows."""
    body = await validated_body(ctx, CreateContactBody)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/contact", method="POST", body=body)
    return parse_data_as(response, CreateContactResponse)


def _declared_size(value: str | None) -> int:
    return int(value) if value and value.isdecimal() else 0


@router.post("/attachment")
async def upload_attachment(ctx: Ctx) -> Response:
    """Stream one attachment through to Django.

    The only route that pipes instead of parsing: read here, a handful of uploads at once would be tens of megabytes
    this server never looks at. So its reply is not validated either, and Django's 400s reach the browser as written.

    The size checked is what the request DECLARES, to refuse what is plainly too large before a stream is opened.
    Django measures the bytes it writes and applies the store's own limit, so a false header buys nothing.
    """
    require_store_feature(ctx, "contactAttachments")
    settings = get_settings()
    if _declared_size(ctx.header("content-length")) > settings.contact_attachment_max_bytes:
        raise HttpError(413, status_text="Payload Too Large")
    return await proxy_upload(ctx, f"{settings.api_base_url}/contact/attachment")
