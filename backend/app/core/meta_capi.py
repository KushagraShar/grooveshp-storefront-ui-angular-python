"""Meta's Conversions API beside the browser's pixel: what a call tells Django about the visitor."""

import re

from app.core.context import RequestContext
from app.settings import get_settings
from app.shared.constants.analytics import META_EVENT_ID_HEADER
from app.shared.cookie_control import COOKIE_CONTROL, cookie_list, is_decision_effective
from app.shared.utils.optional_services import optional_service_names

# The ad-consent category the cookie banner's advertising switch grants.
_AD_STORAGE = "ad_storage"

# What Django reads a visitor's Conversions API facts from (its ``meta_capi/request_context.py``).
_CONSENT_HEADER = "X-Consent-Ads"
_FBP_HEADER = "X-Meta-Fbp"
_FBC_HEADER = "X-Meta-Fbc"

# Django's own rule: a UUID with or without hyphens (the pixel's ids have none).
_META_EVENT_ID = re.compile(r"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|[0-9a-fA-F]{32}")


def ad_consent_headers(ctx: RequestContext) -> dict[str, str]:
    """What a call tells Django about the visitor's ad consent, read from the request.

    Nothing at all unless the saved decision counts for the store as it is now
    (``is_decision_effective``, the rule the app reads it with) and its enabled ids hold
    ``ad_storage``. A decision saved while the banner named other categories, or before the store
    added a service, is no decision, so its old grant is not sent.

    Granted: ``X-Consent-Ads``, the pixel's ``_fbp`` and ``_fbc`` cookies as written (when present),
    and the browser's ``X-Meta-Event-Id`` when it is a UUID. A value that is not one is dropped, not
    an error: the request goes on.
    """
    decided = is_decision_effective(
        ctx.cookie(COOKIE_CONTROL.consent_cookie),
        ctx.cookie(COOKIE_CONTROL.services_cookie),
        optional_service_names(ctx.tenant),
    )
    if not decided or _AD_STORAGE not in (cookie_list(ctx.cookie(COOKIE_CONTROL.enabled_ids_cookie)) or []):
        return {}

    headers = {_CONSENT_HEADER: "granted"}
    if fbp := ctx.cookie("_fbp"):
        headers[_FBP_HEADER] = fbp
    if fbc := ctx.cookie("_fbc"):
        headers[_FBC_HEADER] = fbc
    event_id = ctx.header(META_EVENT_ID_HEADER)
    if event_id and _META_EVENT_ID.fullmatch(event_id):
        headers[META_EVENT_ID_HEADER] = event_id
    return headers


def browse_event_headers(ctx: RequestContext) -> dict[str, str]:
    """The headers that make Django report a ViewContent or AddToCart to Meta, or nothing.

    They are sent only when the store has a pixel, the visitor allows advertising, the browser sent
    the id its own pixel event carries (without it Meta would count two) and this server has the
    secret that proves a call is its own, without which Django reports none.
    """
    if not get_settings().cache_purge_token or not (ctx.tenant or {}).get("metaPixelId"):
        return {}
    headers = ad_consent_headers(ctx)
    return headers if META_EVENT_ID_HEADER in headers else {}
