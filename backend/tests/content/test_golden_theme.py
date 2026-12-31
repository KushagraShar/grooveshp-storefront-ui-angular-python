"""A store's theme compiles to the original's CSS, byte for byte."""

from typing import Any

import pytest

from app.shared.theme.compile import theme_color_of, theme_css
from app.shared.theme.defaults import theme_defaults_for
from app.shared.utils.contrast import contrast_ratio, readable_text_on
from tests.content.golden import golden

THEME = golden("theme")


@pytest.mark.parametrize("theme", THEME["themes"], ids=range(len(THEME["themes"])))
def test_theme_css(theme: dict[str, Any]) -> None:
    assert theme_css(theme["settings"], "volt") == theme["volt"]
    assert theme_css(theme["settings"], None) == theme["own"]
    assert theme_color_of(theme["settings"]) == theme["color"]


def test_theme_defaults() -> None:
    assert theme_defaults_for("volt") == THEME["defaults"]["volt"]
    assert theme_defaults_for(None) == THEME["defaults"]["own"]


def test_contrast() -> None:
    for pair in THEME["contrast"]:
        assert contrast_ratio(pair["first"], pair["second"]) == pytest.approx(pair["ratio"], rel=1e-12)
        assert readable_text_on(pair["first"]) == pair["readable"]
