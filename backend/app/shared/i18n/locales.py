"""The platform's locales. Which of them a store may be served in is per tenant (`tenant_locales.py`)."""

from typing import Final, Literal, TypedDict

SupportedLocale = Literal["el", "en"]

SUPPORTED_LOCALES: Final[tuple[SupportedLocale, ...]] = ("el", "en")
DEFAULT_LOCALE: Final[SupportedLocale] = "el"


class LocaleProperties(TypedDict):
    name: str
    language: str
    dir: Literal["ltr", "rtl"]
    flag: str


LOCALE_PROPERTIES: Final[dict[SupportedLocale, LocaleProperties]] = {
    "el": {"name": "Ελληνικά", "language": "el-GR", "dir": "ltr", "flag": "🇬🇷"},
    "en": {"name": "English", "language": "en-US", "dir": "ltr", "flag": "🇬🇧"},
}
