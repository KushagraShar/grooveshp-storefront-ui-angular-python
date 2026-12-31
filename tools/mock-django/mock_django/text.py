"""Text in the store's two languages."""

import unicodedata
from typing import Any

LOCALES = ("el", "en")


def in_both(field: str, texts: dict[str, Any], suffix: str = "") -> dict[str, dict[str, str]]:
    """`{el: {field: …}, en: {field: …}}` out of a seed row that holds `el` and `en` (or `aboutEl` and `aboutEn`)."""
    names = {locale: f"{suffix}{locale.capitalize()}" if suffix else locale for locale in LOCALES}
    return {locale: {field: texts[name]} for locale, name in names.items()}


def merged(*translations: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Several fields of one record's translations as one."""
    return {locale: {key: value for part in translations for key, value in part[locale].items()} for locale in LOCALES}


def folded(text: str) -> str:
    """Lower case without accents, so that a search for `φορτιστης` finds `φορτιστής`."""
    decomposed = unicodedata.normalize("NFD", text.lower())
    return "".join(letter for letter in decomposed if not unicodedata.combining(letter)).replace("ς", "σ")
