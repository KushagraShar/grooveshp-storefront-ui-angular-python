"""The stylesheet a store's theme document draws its pages with."""

import math
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from typing import Any, Final, Literal, NamedTuple

from app.shared.theme.constants import CONTAINER_MAP, THEME_SHADES, font_stack_value
from app.shared.theme.defaults import ThemeSettings, theme_defaults_for
from app.shared.theme.design import StorefrontDesign
from app.shared.utils.contrast import (
    WCAG_AA_TEXT_CONTRAST,
    contrast_ratio,
    readable_text_on,
    relative_luminance,
    rgb_channels,
)

type Scheme = Literal["light", "dark"]
type BandColour = Literal["ground", "ink"]

_BLACK: Final = "#000000"
_WHITE: Final = "#ffffff"

# The most of its own colour a tinted button is washed with under the pointer, in percent.
_STRONGEST_TINT: Final = 15
# The least contrast between a button at rest and under the pointer that still shows as a change.
_VISIBLE_HOVER_CONTRAST: Final = 1.1
# WCAG 2.x minimum contrast of a graphic with what is beside it (SC 1.4.11).
_WCAG_GRAPHIC_CONTRAST: Final = 3


def _hex(channels: Iterable[float]) -> str:
    # `Math.round`: a half goes up, where Python's `round` takes the even neighbour.
    return "#" + "".join(f"{math.floor(channel + 0.5):02x}" for channel in channels)


def _deep_shade_of(accent: str) -> str:
    """The accent's deep shade: `color-mix(in srgb, <accent> 80%, black)` as a hex, so the text on it can be picked."""
    return _hex(channel * 0.8 for channel in rgb_channels(accent))


def mix_toward(colour: str, target: str, percent: int) -> str:
    """`colour` moved `percent` of the way to `target` in sRGB: `color-mix(in srgb, <colour>, <target> <percent>%)`."""
    return _hex(
        channel * (100 - percent) / 100 + other * percent / 100
        for channel, other in zip(rgb_channels(colour), rgb_channels(target), strict=True)
    )


def _away_from_page(scheme: Scheme) -> str:
    """Where a colour is moved to read better as text: black in the light scheme, white in the dark one."""
    return _BLACK if scheme == "light" else _WHITE


def _own_design_text_grounds(settings: ThemeSettings, scheme: Scheme) -> list[str]:
    """The grounds of a store with its own design: the page and a muted band."""
    neutral = settings["colors"][scheme]["neutral"]["scale"]
    return [neutral["50"], _WHITE] if scheme == "light" else [neutral["950"], neutral["900"]]


def text_grounds_of(settings: ThemeSettings, design: StorefrontDesign | None, scheme: Scheme) -> list[str]:
    """Every ground a text token sits on: the page, the design's muted band, and the store's own band ground."""
    if design == "volt":
        base = [_WHITE, "#f7f7f5"] if scheme == "light" else ["#17171a", "#0e0e10"]
    else:
        base = _own_design_text_grounds(settings, scheme)
    ground = settings["colors"][scheme].get("ground")
    return [*base, ground] if ground else base


def _reads(text: str, ground: str) -> bool:
    return contrast_ratio(text, ground) >= WCAG_AA_TEXT_CONTRAST


def _readable_shade(colour: str, grounds: list[str], toward: str, start: int) -> str:
    """`colour` moved toward `toward`, from `start` percent on, until it reads at 4.5:1 on every ground."""
    for percent in range(start, 100):
        shade = colour if percent == 0 else mix_toward(colour, toward, percent)
        if all(_reads(shade, ground) for ground in grounds):
            return shade
    return toward


def colour_text_on(colour: str, grounds: list[str], toward: str) -> str:
    """`colour` as small text on `grounds`: itself when it already reads, else the nearest shade that does."""
    return _readable_shade(colour, grounds, toward, 0)


def accent_heading_on(accent: str, grounds: list[str], toward: str) -> str:
    """The accent as a heading on `grounds`: a fifth of the way away from them, and further until it reads."""
    return _readable_shade(accent, grounds, toward, 20)


def colour_text_on_tint(colour: str, grounds: list[str], toward: str) -> str:
    """`colour` as small text on a tint of itself over each of `grounds` (a soft or subtle button)."""
    return colour_text_on(colour, [mix_toward(ground, colour, _STRONGEST_TINT) for ground in grounds], toward)


@dataclass(frozen=True, slots=True)
class _DesignHover:
    """How a design paints a solid button under the pointer: its stylesheet value and the colours that draws."""

    css: str
    # Every colour the fill may show as: a fade shows what is behind it, at worst black or white.
    shown_as: Callable[[str], list[str]]
    # The one it shows as on a page of the scheme.
    on_page: Callable[[str], str]


def _step(token: str, toward: Literal["black", "white"]) -> _DesignHover:
    target = _BLACK if toward == "black" else _WHITE

    def on_page(fill: str) -> str:
        return mix_toward(fill, target, 15)

    return _DesignHover(f"color-mix(in srgb, var({token}) 85%, {toward})", lambda fill: [on_page(fill)], on_page)


def _fade(token: str, percent: int, scheme: Scheme) -> _DesignHover:
    return _DesignHover(
        f"color-mix(in oklab, var({token}) {100 - percent}%, transparent)",
        lambda fill: [mix_toward(fill, _BLACK, percent), mix_toward(fill, _WHITE, percent)],
        lambda fill: mix_toward(fill, _WHITE if scheme == "light" else _BLACK, percent),
    )


# Each design's own hover of the action colour (`None`: a store with its own design) ...
_ACTION_HOVER: Final[dict[StorefrontDesign | None, dict[Scheme, _DesignHover]]] = {
    None: {"light": _step("--ui-primary", "black"), "dark": _fade("--ui-primary", 25, "dark")},
    "volt": {"light": _fade("--ui-primary", 10, "light"), "dark": _fade("--ui-primary", 10, "dark")},
}
# ... and of the accent: a step darker, and lighter in Groove Volt's dark scheme, whose accent carries ink.
_ACCENT_HOVER: Final[dict[StorefrontDesign | None, dict[Scheme, _DesignHover]]] = {
    None: {"light": _step("--ui-secondary", "black"), "dark": _step("--ui-secondary", "black")},
    "volt": {"light": _step("--ui-secondary", "black"), "dark": _step("--ui-secondary", "white")},
}


def _hover_of(fill: str, label: str, own: _DesignHover) -> str:
    """A solid `fill` with `label` on it, under the pointer.

    The design's own hover when the label still reads on it and the change shows. A hover that fails moves the fill
    away from its label, by 15% or as much more as shows, or 15% toward it for a fill with no room left that way.
    """

    def shows(hovered: str) -> bool:
        return contrast_ratio(fill, hovered) >= _VISIBLE_HOVER_CONTRAST

    if shows(own.on_page(fill)) and all(_reads(label, hovered) for hovered in own.shown_as(fill)):
        return own.css
    away, toward = (_BLACK, _WHITE) if relative_luminance(label) > 0.5 else (_WHITE, _BLACK)
    for percent in range(15, 51):
        further = mix_toward(fill, away, percent)
        if shows(further):
            return further
    return mix_toward(fill, toward, 15)


class SolidPair(NamedTuple):
    """The text on a solid colour, and that colour under the pointer."""

    label: str
    hover: str


def _inverted_text_of(settings: ThemeSettings, design: StorefrontDesign | None, scheme: Scheme) -> str:
    """The text each design sets on an inverted surface: white in the light scheme, near-black in the dark one."""
    if scheme == "light":
        return _WHITE
    return "#17171a" if design == "volt" else settings["colors"]["dark"]["neutral"]["scale"]["900"]


def _action_pair(settings: ThemeSettings, design: StorefrontDesign | None, scheme: Scheme) -> SolidPair:
    """On the action colour: the design's inverted text wherever it reads, else the readable one."""
    action = settings["colors"][scheme]["action"]
    inverted = _inverted_text_of(settings, design, scheme)
    label = inverted if _reads(inverted, action) else readable_text_on(action)
    return SolidPair(label, _hover_of(action, label, _ACTION_HOVER[design][scheme]))


def _is_picked_accent(accent: str, design: StorefrontDesign | None, scheme: Scheme) -> bool:
    """Whether the store picked its accent, rather than keeping the design's own."""
    return accent.lower() != theme_defaults_for(design)["colors"][scheme]["accent"].lower()


def _accent_pair(accent: str, design: StorefrontDesign | None, scheme: Scheme) -> SolidPair:
    """On the accent: the design pairs its own accent with its own ink, a picked one gets the readable text."""
    if _is_picked_accent(accent, design, scheme):
        label = readable_text_on(accent)
    else:
        label = "#0e0e10" if design == "volt" and scheme == "dark" else _WHITE
    return SolidPair(label, _hover_of(accent, label, _ACCENT_HOVER[design][scheme]))


def _surface_of(settings: ThemeSettings, design: StorefrontDesign | None, scheme: Scheme) -> str:
    """The page's surface (`--ui-bg`), which a radio's dot and a switch's thumb are drawn in."""
    if design == "volt":
        return _WHITE if scheme == "light" else "#17171a"
    return _own_design_text_grounds(settings, scheme)[0]


def _knob_on(fill: str, surface: str, label: str) -> str:
    """A dot or a thumb on a solid `fill`: the page's surface where it shows at 3:1 or more, else the fill's label."""
    return surface if contrast_ratio(surface, fill) >= _WCAG_GRAPHIC_CONTRAST else label


def _scheme_tokens(settings: ThemeSettings, scheme: Scheme, design: StorefrontDesign | None) -> list[str]:
    """The custom properties a colour scheme sets."""
    colours: dict[str, Any] = settings["colors"][scheme]
    action = _action_pair(settings, design, scheme)
    accent = _accent_pair(colours["accent"], design, scheme)
    grounds = text_grounds_of(settings, design, scheme)
    toward = _away_from_page(scheme)
    surface = _surface_of(settings, design, scheme)
    tokens = {
        "primary": colours["action"],
        "on-primary": action.label,
        "primary-hover": action.hover,
        "primary-text": colour_text_on(colours["action"], grounds, toward),
        # The mark on a fill of the primary scale's own 500 (webside's filter boxes).
        "on-primary-500": readable_text_on(colours["primary"]["scale"]["500"]),
        "secondary": colours["accent"],
        "secondary-hover": accent.hover,
        "knob-on-primary": _knob_on(colours["action"], surface, action.label),
        "knob-on-secondary": _knob_on(colours["accent"], surface, accent.label),
        "success": colours["success"],
        "warning": colours["warning"],
        "error": colours["error"],
        "info": colours["info"],
        "liked": colours["liked"],
    }
    # What a tinted button writes its words and icon in.
    for name in ("primary", "success", "info", "warning", "error"):
        colour = colours["action" if name == "primary" else name]
        tokens[f"{name}-on-tint"] = colour_text_on_tint(colour, grounds, toward)
    # The design's stylesheet writes the text on its own accent.
    if _is_picked_accent(colours["accent"], design, scheme):
        tokens["on-secondary"] = accent.label
    for name in ("primary", "secondary", "neutral"):
        for shade in THEME_SHADES:
            tokens[f"color-{name}-{shade}"] = colours[name]["scale"][shade]
    return [f"--ui-{name}: {value}" for name, value in tokens.items()]


def _band_token(settings: ThemeSettings, colour: BandColour, scheme: Scheme) -> list[str]:
    """The ground a store gives its bands. A scheme that sets none, where the other does, says so (`initial`)."""
    colours = settings["colors"]
    if not colours["light"].get(colour) and not colours["dark"].get(colour):
        return []
    return [f"--ds-theme-{colour}: {colours[scheme].get(colour) or 'initial'}"]


def theme_css(settings: ThemeSettings, design: StorefrontDesign | None) -> str:
    """Every token the theme holds, for the light scheme on `html:root` and the dark one on `html.dark`.

    Each scheme is also written for a part of the page forced into it (`html .light`, `html .dark`), so that part takes
    the store's own colours. The selectors' weight beats the stylesheet's `:root` and `.dark` whatever the order.
    """
    deep = _deep_shade_of(settings["colors"]["light"]["accent"])
    fonts = settings["fonts"]
    shared = [
        f"--ui-radius: {settings['radius']}",
        f"--ui-container: {CONTAINER_MAP[settings['container']]}",
        f"--font-sans: {font_stack_value(fonts['sans'])}",
        f"--font-display: {font_stack_value(fonts['display'])}",
        f"--font-mono: {font_stack_value(fonts['mono'])}",
        # The light accent's deep shade in BOTH schemes: a fill that keeps the store's hue on a part forced dark, and
        # the readable text on it, which is not the accent's own.
        f"--ui-secondary-deep: {deep}",
        f"--ui-on-secondary-deep: {readable_text_on(deep)}",
    ]

    def block(scheme: Scheme) -> str:
        tokens = [*shared, *_scheme_tokens(settings, scheme, design)]
        # Groove Volt treats an accent heading in its own stylesheet.
        if design is None:
            accent = settings["colors"][scheme]["accent"]
            grounds = _own_design_text_grounds(settings, scheme)
            tokens.append(f"--ds-accent-heading: {accent_heading_on(accent, grounds, _away_from_page(scheme))}")
        return "; ".join([*tokens, *_band_token(settings, "ground", scheme)])

    def ink(selector: str, scheme: Scheme) -> str:
        # A band on ink is a part forced dark, and its ground is the page's: never written for such a part.
        return "".join(f" {selector} {{ {token} }}" for token in _band_token(settings, "ink", scheme))

    return (
        f"html:root, html .light {{ {block('light')} }} html.dark, html .dark {{ {block('dark')} }}"
        f"{ink('html:root', 'light')}{ink('html.dark', 'dark')}"
    )


def theme_color_of(settings: ThemeSettings) -> str:
    """The colour a browser tints its own chrome with for the store: the accent of the light scheme."""
    return settings["colors"]["light"]["accent"]
