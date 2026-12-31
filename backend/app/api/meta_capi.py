"""Meta's Conversions API beside the browser's pixel."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx
from app.core.django_limits import COUNT_LIMIT_MS
from app.core.meta_capi import browse_event_headers
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.django import ReportViewContentBody, ReportViewContentResponse
from app.settings import get_settings

router = APIRouter()


@router.post("/api/meta-capi/view-content")
async def report_view_content(ctx: Ctx) -> Any:
    """Report a product view. Django is asked nothing unless this request may be reported; the answer is then empty."""
    require_store_feature(ctx, "catalogue")
    body = await validated_body(ctx, ReportViewContentBody)
    headers = browse_event_headers(ctx)
    if not headers:
        return None
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/meta-capi/view-content",
        method="POST",
        headers=headers,
        body=body,
        timeout=COUNT_LIMIT_MS,
    )
    return parse_data_as(response, ReportViewContentResponse)
