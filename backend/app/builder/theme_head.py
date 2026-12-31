"""What a store's theme puts in the head of each of its pages: its font faces, its `theme-color`, its stylesheet."""

from functools import cache
from typing import Any

from app.builder.store_theme import request_store_theme
from app.core.context import RequestContext
from app.shared.data_files import load_data
from app.shared.theme.compile import theme_color_of, theme_css
from app.shared.theme.constants import FONT_FAMILY_NAMES, PLATFORM_THEME_COLOR
from app.shared.theme.design import resolve_design
from app.shared.utils.builder_editor import is_builder_editor_path


@cache
def _font_faces() -> list[dict[str, str]]:
    """Every `@font-face` rule of the selectable families: `{family, rule}`, a family's fallback metrics among them."""
    return load_data("fonts/fonts.json")


def font_faces_style(fonts: dict[str, Any]) -> str:
    """The faces of the families the theme sets, inline: all the selectable ones would be 76 KB in every page."""
    families = {FONT_FAMILY_NAMES.get(key) for role in ("sans", "display", "mono") if (key := fonts.get(role))}
    rules = "".join(face["rule"] for face in _font_faces() if face["family"] in families)
    return f"<style>{rules}</style>" if rules else ""


def _theme_color_tag(color: str) -> str:
    return f'<meta name="theme-color" content="{color}">'


async def theme_head_html(ctx: RequestContext) -> str:
    """The head markup of the page at `ctx`, for the end of its `<head>`.

    The stylesheet is unlayered and last, so it wins over the app's own. A page with no store, and the page editor,
    which is drawn in the platform's look, get the platform's `theme-color` alone.
    """
    if not ctx.tenant or is_builder_editor_path(ctx.path):
        return _theme_color_tag(PLATFORM_THEME_COLOR)
    settings = await request_store_theme(ctx)
    nonce = getattr(ctx.state, "csp_nonce", None)
    nonce_attribute = f' nonce="{nonce}"' if nonce else ""
    css = theme_css(settings, resolve_design(ctx.tenant.get("schemaName")))
    return (
        f"{font_faces_style(settings['fonts'])}{_theme_color_tag(theme_color_of(settings))}"
        f'<style id="tenant-theme"{nonce_attribute}>{css}</style>'
    )
