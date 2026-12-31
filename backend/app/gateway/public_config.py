"""What of the configuration every browser may read.

It is in every store's HTML, so each value is the platform's own: a fallback for a request without a store, never a
store's data.
"""

from typing import Any

from app.settings import get_settings


def public_config() -> dict[str, Any]:
    settings = get_settings()
    return {
        "appTitle": settings.public_app_title,
        "environment": settings.public_environment,
        "baseUrl": settings.public_base_url,
        "djangoHostName": settings.public_django_host_name,
        "djangoUrl": settings.public_django_url,
        "googleGsiEnable": settings.public_google_gsi_enable,
        "i18n": {"baseUrl": settings.public_i18n_base_url},
        "mapsTileJsonUrl": settings.public_maps_tile_json_url,
        "mediaStreamOrigin": settings.public_media_stream_origin,
        "mediaStreamPath": settings.public_media_stream_path,
        "static": {"origin": settings.public_static_origin},
        "version": settings.public_version,
        "site": {
            "url": settings.site_url,
            "name": settings.site_name,
            "description": settings.site_description,
            "defaultLocale": settings.site_default_locale,
        },
    }
