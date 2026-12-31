"""The locale a page's path is for: `prefix_except_default` puts every locale but the default one in the URL."""

import re

from app.shared.i18n.locales import DEFAULT_LOCALE, SUPPORTED_LOCALES

# `/en`, `/en/`, `/en/products`, `/en-us/products`: a prefixed home page carries no further segment.
_LOCALE_PREFIX_RE = re.compile(r"^/([a-z]{2})(?:-[a-z]{2})?(?=/|$)", re.IGNORECASE)


def split_locale(path: str) -> tuple[str, str]:
    """The locale of `path` and the route beneath the prefix.

    The prefix is checked against the platform's locales, not trusted as "any two letters": `/eu/policy` is a route.
    """
    route = path.removesuffix("/") or "/"
    match = _LOCALE_PREFIX_RE.match(route)
    candidate = match.group(1).lower() if match else None
    if candidate is None or candidate not in SUPPORTED_LOCALES:
        return DEFAULT_LOCALE, route
    return candidate, _LOCALE_PREFIX_RE.sub("", route, count=1) or "/"


def localized_path(locale: str, route: str) -> str:
    """A route's path in a locale, the inverse of `split_locale`."""
    if locale == DEFAULT_LOCALE:
        return route
    return f"/{locale}" if route == "/" else f"/{locale}{route}"


def locale_from_path(path: str) -> str:
    return split_locale(path)[0]
