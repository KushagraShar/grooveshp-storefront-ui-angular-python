"""Strips Django's allauth tokens from what the browser is answered."""

from typing import Any

_TOKEN_NAMES = frozenset({"session_token", "access_token"})


def without_all_auth_tokens(body: Any) -> Any:
    """An allauth body without the session and access tokens in its `meta`, or in the `meta` of anything it wraps.

    Django hands them to the storefront's server, which keeps them in the sealed session. The browser never needs
    one, and a token it holds is one a script on the page can read.
    """
    if isinstance(body, list):
        return [without_all_auth_tokens(item) for item in body]
    if not isinstance(body, dict):
        return body
    return {
        key: _without_token_names(value)
        if key == "meta" and isinstance(value, dict)
        else without_all_auth_tokens(value)
        for key, value in body.items()
    }


def _without_token_names(meta: dict[str, Any]) -> dict[str, Any]:
    return {name: value for name, value in meta.items() if name not in _TOKEN_NAMES}
