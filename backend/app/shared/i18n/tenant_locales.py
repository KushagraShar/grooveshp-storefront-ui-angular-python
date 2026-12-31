"""Which locales a store may be served in, and the one a page of it is rendered in.

`SUPPORTED_LOCALES` is platform-wide; `Tenant.available_locales` is the store's allow-list on top of it. Django's
`tenant_storefront_locales` is this rule, rule for rule.
"""

from collections.abc import Mapping
from typing import Any, cast

from app.shared.i18n.locales import DEFAULT_LOCALE, SUPPORTED_LOCALES, SupportedLocale


def _is_supported(code: object) -> bool:
    return code in SUPPORTED_LOCALES


def tenant_allowed_locales(tenant: Mapping[str, Any] | None) -> list[SupportedLocale]:
    """The locales the store is served in. No tenant at all gets every one, so a failed lookup locks nobody out."""
    if not tenant:
        return list(SUPPORTED_LOCALES)
    listed = [code for code in tenant.get("availableLocales") or [] if _is_supported(code)]
    if listed:
        return listed
    fallback = tenant.get("defaultLocale")
    return [cast(SupportedLocale, fallback)] if _is_supported(fallback) else [DEFAULT_LOCALE]


def served_locale(candidate: str | None, tenant: Mapping[str, Any] | None) -> SupportedLocale:
    """The locale a page for `candidate` is rendered in on this store.

    Anything the store does not serve resolves to `DEFAULT_LOCALE`, which is always served: it is what the
    unprefixed path renders, listed or not.
    """
    if not candidate or candidate == DEFAULT_LOCALE or not _is_supported(candidate):
        return DEFAULT_LOCALE
    locale = cast(SupportedLocale, candidate)
    return locale if locale in tenant_allowed_locales(tenant) else DEFAULT_LOCALE
