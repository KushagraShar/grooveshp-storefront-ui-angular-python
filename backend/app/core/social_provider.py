"""Whether the store lets shoppers sign in with a social provider."""

from app.core.backend_fetch import backend_fetch_for
from app.core.context import RequestContext
from app.core.error import HttpError
from app.core.locale import request_locale
from app.core.parser import parse_data_as
from app.core.tenant_host import request_tenant_host
from app.schemas import allauth
from app.settings import get_settings
from app.shared.utils.social_providers import usable_social_providers


async def require_social_provider(ctx: RequestContext, provider: str) -> None:
    """Answer 404 unless the store offers `provider` for sign-in.

    The OAuth routes start a flow with the platform's app credentials whatever the store allows, so a store that
    switched a provider off would still send a shopper through that provider's consent screen, only for Django to
    refuse the token. The list is the one the sign-in buttons draw, from the store's public allauth config.
    """
    fetch_for_store = backend_fetch_for(request_tenant_host(ctx), locale=request_locale(ctx))
    response = await fetch_for_store(f"{get_settings().django_url}/_allauth/app/v1/config")
    config = parse_data_as(response, allauth.GetAllauthAppV1ConfigResponse)
    if not any(entry["id"] == provider for entry in usable_social_providers(config["data"])):
        raise HttpError(404, status_text="Not Found")
