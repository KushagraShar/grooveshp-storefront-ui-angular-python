"""WCAG 2.x contrast for `#RRGGBB` colours."""

from typing import Final

# WCAG 2.x minimum contrast for normal-size text (SC 1.4.3, level AA).
WCAG_AA_TEXT_CONTRAST: Final = 4.5

_WHITE: Final = "#ffffff"
# The platform's near-black ink, preferred over pure black wherever it is readable.
_INK: Final = "#171717"
_BLACK: Final = "#000000"


def rgb_channels(colour: str) -> tuple[int, int, int]:
    """The three channels of a `#RRGGBB` colour, 0 to 255."""
    return int(colour[1:3], 16), int(colour[3:5], 16), int(colour[5:7], 16)


def relative_luminance(colour: str) -> float:
    """WCAG 2.x relative luminance, 0 (black) to 1 (white)."""

    def linear(channel: int) -> float:
        value = channel / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    red, green, blue = (linear(channel) for channel in rgb_channels(colour))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def contrast_ratio(first: str, second: str) -> float:
    """WCAG 2.x contrast ratio between two colours, 1 to 21."""
    darker, lighter = sorted((relative_luminance(first), relative_luminance(second)))
    return (lighter + 0.05) / (darker + 0.05)


def readable_text_on(background: str) -> str:
    """The text colour for a solid `background`, always at least AA: white, else the platform's ink, else black.

    Black never fails where white does, so the last step closes the band that neither white nor ink reaches.
    """
    for text in (_WHITE, _INK):
        if contrast_ratio(text, background) >= WCAG_AA_TEXT_CONTRAST:
            return text
    return _BLACK
