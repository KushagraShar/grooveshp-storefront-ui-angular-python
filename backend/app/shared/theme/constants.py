"""The per-tenant design-token vocabulary.

Every value a store can influence is an allow-listed key mapped through these tables or a checked hex colour: a raw
string is never written into CSS.
"""

from typing import Final, TypedDict

from app.shared.data_files import load_data


class _ThemeData(TypedDict):
    containers: dict[str, str]
    fontStacks: dict[str, str]
    fontFamilies: dict[str, str]
    palettes: dict[str, dict[str, str]]


_DATA: Final[_ThemeData] = load_data("theme.json")

# The shades of a colour scale (`--ui-color-<name>-<shade>`), lightest first.
THEME_SHADES: Final = ("50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950")

# Container width presets and the value of `--ui-container` each one is.
CONTAINER_MAP: Final = _DATA["containers"]

# The font stacks a store may pick, by key. `system` and `system-mono` are the system's own, with no web font.
FONT_ALLOWLIST: Final = _DATA["fontStacks"]

# The family names of the entries above that are self-hosted web fonts.
FONT_FAMILY_NAMES: Final = _DATA["fontFamilies"]

# Tailwind's palettes as hex, by name and shade.
TAILWIND_PALETTES: Final = _DATA["palettes"]

# The `theme-color` of a page that is not drawn with a store's theme (the page editor, a page with no store) and of a
# manifest with none: the platform's neutral ink.
PLATFORM_THEME_COLOR: Final = "#1a202c"


def font_stack_value(key: str) -> str:
    """The value a tenant token takes for the font `key`.

    A self-hosted family is its compiled stack, `--font-stack-<key>` of the global stylesheet: the fallback faces in it
    are sized to the family's metrics, so the text does not reflow when the web font arrives.
    """
    return f"var(--font-stack-{key})" if key in FONT_FAMILY_NAMES else FONT_ALLOWLIST[key]
