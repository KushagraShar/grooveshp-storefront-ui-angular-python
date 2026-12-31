"""The theme a new store of each design starts with: what that design renders for a store that changed nothing."""

from typing import Any

from app.shared.theme.constants import TAILWIND_PALETTES
from app.shared.theme.design import StorefrontDesign

type ThemeSettings = dict[str, Any]
"""The root settings of a theme document (`zThemeSettings` in the source), with the names on the wire."""


def _palette(name: str) -> dict[str, Any]:
    return {"source": TAILWIND_PALETTES[name]["500"], "scale": dict(TAILWIND_PALETTES[name])}


def _scales() -> dict[str, Any]:
    """The palettes every design starts from: Nuxt UI's colours as the app config sets them."""
    return {"primary": _palette("neutral"), "secondary": _palette("blue"), "neutral": _palette("zinc")}


def theme_defaults_for(design: StorefrontDesign | None) -> ThemeSettings:
    if design == "volt":
        return {
            "colors": {
                "light": {
                    **_scales(),
                    "action": "#17171a", "actionLinked": False, "accent": "#0038e8", "success": "#13703a",
                    "warning": "#8a5a00", "error": "#b4232a", "info": "#0030c4", "liked": "#ff00bd",
                },
                "dark": {
                    **_scales(),
                    "action": "#f7f7f5", "actionLinked": False, "accent": "#4d73ff", "success": "#4ade80",
                    "warning": "#fbbf24", "error": "#f87171", "info": "#8aa4ff", "liked": "#ff00bd",
                },
            },
            "radius": "0.75rem",
            "fonts": {"sans": "manrope", "display": "geologica", "mono": "jetbrains-mono"},
            "container": "comfortable",
        }  # fmt: skip

    def status_colours(shade: str) -> dict[str, str]:
        return {
            "success": TAILWIND_PALETTES["green"][shade],
            "warning": TAILWIND_PALETTES["yellow"][shade],
            "error": TAILWIND_PALETTES["red"][shade],
            "info": TAILWIND_PALETTES["blue"][shade],
            "liked": "#ff00bd",
        }

    neutral = TAILWIND_PALETTES["neutral"]
    return {
        "colors": {
            "light": {**_scales(), "action": neutral["500"], "actionLinked": True, "accent": "#003dff",
                      **status_colours("600")},
            "dark": {**_scales(), "action": neutral["100"], "actionLinked": True, "accent": "#3364ff",
                     **status_colours("400")},
        },
        "radius": "0.25rem",
        "fonts": {"sans": "system", "display": "system", "mono": "system-mono"},
        "container": "wide",
    }  # fmt: skip
