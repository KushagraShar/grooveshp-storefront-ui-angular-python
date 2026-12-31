"""What the storefront counts: cookie decisions in the log, recommendations at Django."""

from typing import Any

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_headers
from app.core.context import Ctx
from app.core.django_limits import COUNT_LIMIT_MS
from app.core.parser import parse_data_as
from app.core.rate_limit import RateLimit, enforce_rate_limit
from app.core.store_feature import require_store_feature
from app.core.validation import validated_body
from app.schemas.body.cookie_consent import CookieConsentEventBody
from app.schemas.django import ApiV1RecommendationsEventsCreateBody, ApiV1RecommendationsEventsCreateResponse
from app.settings import get_settings

router = APIRouter()

# Per visitor and store: far above what a person does, low enough to blunt a script.
_CONSENT_LIMIT = RateLimit("cookie-consent", window_seconds=60, max_requests=30)
_RECOMMENDATION_LIMIT = RateLimit("recommendation-event", window_seconds=60, max_requests=60)


@router.post("/api/analytics/cookie-consent")
async def log_cookie_consent(ctx: Ctx) -> None:
    await enforce_rate_limit(ctx, _CONSENT_LIMIT)
    body = await validated_body(ctx, CookieConsentEventBody)
    cookies = {"event": body["event"]}
    if body["event"] == "consent_decision":
        cookies |= {
            "decision": body["decision"],
            "enabled_ids": body["enabledIds"],
            "enabled_count": len(body["enabledIds"]),
        }
    ctx.log.set(cookies=cookies)


@router.post("/api/analytics/recommendation-event")
async def count_recommendation_event(ctx: Ctx) -> Any:
    """An impression goes out without an id and Django mints the showing's, which the strip's clicks then carry."""
    require_store_feature(ctx, "productSuggestions")
    await enforce_rate_limit(ctx, _RECOMMENDATION_LIMIT)
    body = await validated_body(ctx, ApiV1RecommendationsEventsCreateBody)
    response = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/recommendations/events",
        method="POST",
        # The identity a purchase is matched against later: the basket's own.
        headers=await get_cart_headers(ctx),
        body=body,
        timeout=COUNT_LIMIT_MS,
    )
    ctx.status_code = 202
    return parse_data_as(response, ApiV1RecommendationsEventsCreateResponse)
