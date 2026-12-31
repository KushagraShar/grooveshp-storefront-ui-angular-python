"""The social sign-in providers a shopper can actually use on the store."""

from collections.abc import Mapping
from typing import Any


def usable_social_providers(config: Mapping[str, Any] | None) -> list[dict[str, Any]]:
    """The providers of allauth's config data that sign a shopper in here.

    allauth lists every provider the store allows and has an app row for, credentials or not; one without a client id
    cannot sign anyone in. This server runs the provider's OAuth itself and hands the provider's token to allauth,
    which takes it only from a provider that offers the `provider_token` flow. One that offers only
    `provider_redirect` has no way in: that flow is for allauth's browser client, which Django does not serve.

    The sign-in buttons follow the same rule, so a provider has a route exactly when it has a button.
    """
    providers = ((config or {}).get("socialaccount") or {}).get("providers", [])
    return [
        provider for provider in providers if provider.get("client_id") != "" and "provider_token" in provider["flows"]
    ]
