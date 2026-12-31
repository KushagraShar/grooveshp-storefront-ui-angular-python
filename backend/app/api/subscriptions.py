"""Newsletters and the topics a shopper subscribes to."""

from typing import Any, Final
from urllib.parse import quote

from fastapi import APIRouter

from app.core.auth import create_headers, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.bearer import bearer
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.store_feature import require_store_feature
from app.core.validation import router_params, validated_body, validated_query
from app.schemas import django
from app.schemas.body.newsletter_form import NewsletterFormBody
from app.settings import get_settings
from app.shared.i18n.newsletter_consent import newsletter_consent_text

router = APIRouter(prefix="/api/subscriptions", tags=["subscriptions"])

# Django's refusal of a topic it cannot subscribe to, given here without asking it to subscribe. The `detail` is in
# English since no form shows it (each words a failure itself); the `code` is Django's.
_NEWSLETTER_UNAVAILABLE: Final = {
    "detail": "This store has no such newsletter to subscribe to.",
    "code": "newsletter_unavailable",
}


def _subscription_url(resource: str = "") -> str:
    return f"{get_settings().api_base_url}/user/subscription{resource}"


# --- the newsletter forms ---


def _availability_key(ctx: RequestContext) -> str:
    topic = ctx.query.get("topic")
    if topic is None:
        return tenant_cache_key(ctx, "newsletter:availability")
    named = ",".join(topic) if isinstance(topic, list) else topic
    return tenant_cache_key(ctx, f"newsletter:availability:{quote(named, safe='')}")


@router.get("/newsletter")
@cached_route(name="NewsletterAvailability", max_age=60, stale_max_age=60 * 10, swr=True, key=_availability_key)
async def get_newsletter_availability(ctx: Ctx) -> Any:
    """Whether a newsletter form can be offered: the store has the newsletter a submission would land in.

    That is the topic `topic` names (a newsletter band's), else the store's default newsletter topic. The answer is
    store configuration, never per visitor, with a short window so a topic the merchant just created shows the form
    within a minute.
    """
    require_store_feature(ctx, "newsletter")
    query = await validated_query(ctx, django.GetNewsletterAvailabilityQuery)
    response = await backend_fetch(ctx)(_subscription_url("/newsletter"), query=query)
    return parse_data_as(response, django.GetNewsletterAvailabilityResponse)


@router.post("/newsletter")
async def subscribe_to_newsletter(ctx: Ctx) -> Any:
    """Subscribe an address to the topic `topic` names, else to the store's default newsletter (double opt-in).

    The browser sends the address and the ticked box; the consent SENTENCE is added here, in the request's locale: a
    consent record the client composed would be only as trustworthy as the client. A request that names a topic
    consents to THAT newsletter by name, so Django is asked for the topic's name first (never the browser). A topic
    Django calls unavailable is refused here as Django refuses it, and nothing is posted.

    Django answers 202 for every accepted address; it never says whether one is known.
    """
    require_store_feature(ctx, "newsletter")
    client = backend_fetch(ctx)
    url = _subscription_url("/newsletter")
    body = await validated_body(ctx, NewsletterFormBody)
    # Django records the visitor's IP and user agent as part of the consent and throttles both calls per caller, which
    # must be the visitor and not this server.
    headers = create_headers(ctx)

    newsletter: str | None = None
    if "topic" in body:
        availability = parse_data_as(
            await client(url, query={"topic": body["topic"]}, headers=headers),
            django.GetNewsletterAvailabilityResponse,
        )
        newsletter = availability["name"]
        if not availability["available"] or newsletter is None:
            ctx.status_code = 404
            return _NEWSLETTER_UNAVAILABLE

    response = await client(
        url,
        method="POST",
        headers=headers,
        body={**body, "consentText": newsletter_consent_text(request_locale(ctx), newsletter)},
    )
    return parse_data_as(response, django.SubscribeToNewsletterResponse)


@router.post("/confirm/{token}")
async def confirm_subscription(ctx: Ctx) -> Any:
    """Confirm a pending subscription with the token from its email.

    POST only: the emailed link opens a page whose button calls this, so a mail scanner that prefetches the link
    confirms nothing. Django records the confirmation's time and IP, hence `create_headers`. A 400 (unknown token) and
    a 410 (expired link) reach the page with their status, so it can say which one it was.
    """
    params = await router_params(ctx, django.ConfirmSubscriptionByTokenPath)
    response = await backend_fetch(ctx)(
        _subscription_url(f"/confirm/{quote(params['token'], safe='')}"), method="POST", headers=create_headers(ctx)
    )
    return parse_data_as(response, django.ConfirmSubscriptionByTokenResponse)


# --- the signed-in shopper's topics ---


@router.get("/topics")
async def list_topics(ctx: Ctx) -> Any:
    require_store_feature(ctx, "newsletter")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, django.ListSubscriptionTopicQuery)
    response = await backend_fetch(ctx)(_subscription_url("/topic"), query=query, headers=bearer(access_token))
    return parse_data_as(response, django.ListSubscriptionTopicResponse)


@router.post("/topics/{id}/subscribe")
async def subscribe_to_topic(ctx: Ctx) -> Any:
    """Subscribe through Django's topic action, not by creating a subscription row.

    The action applies the topic's confirmation rule, records the language, and re-arms an UNSUBSCRIBED or BOUNCED row
    that a fresh one would collide with.
    """
    require_store_feature(ctx, "newsletter")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.SubscribeToTopicPath)
    response = await backend_fetch(ctx)(
        _subscription_url(f"/topic/{params['id']}/subscribe"), method="POST", headers=bearer(access_token)
    )
    return parse_data_as(response, django.SubscribeToTopicResponse)


@router.get("/user")
async def list_user_subscriptions(ctx: Ctx) -> Any:
    require_store_feature(ctx, "newsletter")
    access_token = await require_all_auth_access_token(ctx)
    query = await validated_query(ctx, django.ListUserSubscriptionQuery)
    response = await backend_fetch(ctx)(_subscription_url(), query=query, headers=bearer(access_token))
    return parse_data_as(response, django.ListUserSubscriptionResponse)


@router.delete("/user/{id}")
async def delete_user_subscription(ctx: Ctx) -> Any:
    require_store_feature(ctx, "newsletter")
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, django.DestroyUserSubscriptionPath)
    response = await backend_fetch(ctx)(
        _subscription_url(f"/{params['id']}"), method="DELETE", headers=bearer(access_token)
    )
    return parse_data_as(response, django.DestroyUserSubscriptionResponse)
