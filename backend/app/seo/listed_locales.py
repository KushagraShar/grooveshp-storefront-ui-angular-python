"""The languages a blog post is listed in, by the sitemap and the news sitemap."""

from collections.abc import Mapping
from typing import Any

from app.shared.utils.translations import translated_locales


def listed_post_locales(post: Mapping[str, Any]) -> list[str]:
    """Those with a text, as Django says and the post's own canonical is decided, and with the title results show."""
    titled = translated_locales(post["translations"], "title")
    return [locale for locale in post["translatedLocales"] if locale in titled]
