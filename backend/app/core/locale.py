"""The language a request is answered in."""

from collections.abc import Mapping
from typing import Any

from app.core.context import RequestContext
from app.shared.i18n.locale_from_path import locale_from_path
from app.shared.i18n.locales import DEFAULT_LOCALE, SupportedLocale
from app.shared.i18n.tenant_locales import served_locale


def page_locale(path: str, language_header: str | None, tenant: Mapping[str, Any] | None) -> SupportedLocale:
    """The language of the page a request is for: a page's own path, or the `X-Language` an `/api` call states.

    Clamped by `served_locale`, so a missing, unknown or unserved value is the language the unprefixed page renders.
    """
    candidate = language_header if path.startswith("/api/") else locale_from_path(path)
    return served_locale(candidate, tenant)


def request_locale(ctx: RequestContext) -> str:
    """The language this request is answered in, as `app/middleware/locale.py` resolved it once."""
    return ctx.locale or DEFAULT_LOCALE
