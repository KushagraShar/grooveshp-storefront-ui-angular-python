"""A friend's invitation (`?ref=<code>`), taken out of the address of any page and kept until the shopper signs up.

Only while the store rewards the invited friend: otherwise `ref` is nobody's invitation and the address stays as it
came. By a redirect, so no page is ever rendered for an address that holds a code and no tracker sees it, and after the
redirect to the primary domain, so the cookie is set on the host the shopper stays on. The first invitation wins, and a
signed-in shopper is a customer already.
"""

import re

import orjson
from starlette.responses import Response

from app.core.context import RequestContext
from app.core.edge_cache import PRIVATE_CACHE_CONTROL
from app.core.log import log
from app.core.referral import referral_code_of
from app.core.user_session import read_user_session
from app.shared.constants.referral import (
    REFERRAL_CODE_PATTERN,
    REFERRAL_COOKIE,
    REFERRAL_COOKIE_MAX_AGE,
    REFERRAL_PARAM,
)
from app.shared.utils.referral import referral_terms
from app.shared.utils.store_feature import store_feature_on
from app.shared.utils.tracking_params import without_query_params


async def referral(ctx: RequestContext) -> Response | None:
    if ctx.method != "GET" or ctx.path.startswith("/api/") or REFERRAL_PARAM not in ctx.query:
        return None
    if not await _store_pays_referrals(ctx):
        return None

    asked = ctx.query[REFERRAL_PARAM]
    code = asked if isinstance(asked, str) else asked[0]
    if (
        REFERRAL_CODE_PATTERN.match(code)
        and referral_code_of(ctx) is None
        and not (await read_user_session(ctx)).get("user")
    ):
        # Not http-only: the sign-up page reads it to say that an invitation applies.
        ctx.set_cookie(REFERRAL_COOKIE, code, max_age=REFERRAL_COOKIE_MAX_AGE)

    clean = without_query_params(ctx.url, lambda name: name == REFERRAL_PARAM)
    # One leading slash: `//other.host` would be a redirect off the store.
    response = ctx.redirect(re.sub(r"^[/\\]+", "/", clean), 302)
    response.headers["cache-control"] = PRIVATE_CACHE_CONTROL
    return response


async def _store_pays_referrals(ctx: RequestContext) -> bool:
    """Read from the store's public settings, the one cached copy Django purges.

    When they cannot be read the page is served as asked, the code still in its address for the next load.
    """
    from app.api.settings.public import get_public_settings

    loyalty_on = ctx.tenant is not None and store_feature_on(ctx.tenant, "loyalty")
    if not loyalty_on:
        return False
    try:
        # Without the visitor's validators, which could turn the answer into an empty 304.
        answer = await get_public_settings(ctx.for_cached_route())
        return referral_terms(orjson.loads(answer.body)["values"], loyalty_on) is not None
    except Exception as error:
        log.warn("referral", "public settings unreadable, the invitation was not kept", error=str(error))
        return False
