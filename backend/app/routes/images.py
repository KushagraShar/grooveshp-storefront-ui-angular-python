"""The storefront's own pictures, resized (`/_ipx/w_320&f_webp/img/logo.png`), as the `ipx` service did for the source.

The files are the build's, never a merchant's, which the Media Stream service serves. Of ipx's operations it does the
ones the app asks for: `w`, `h`, `s` (both), `fit`, `b`(ackground), `q`(uality) and `f`(ormat). No picture is ever
enlarged, so no address costs more than the picture it names.
"""

import asyncio
import hashlib
import io
import re
from dataclasses import dataclass
from email.utils import formatdate
from pathlib import Path
from typing import Final, Literal, cast, get_args
from urllib.parse import unquote

from fastapi import APIRouter
from PIL import Image, ImageColor, ImageOps, UnidentifiedImageError
from starlette.responses import Response

from app.core.cached_route import is_not_modified
from app.core.context import Ctx
from app.core.exceptions import HttpError
from app.settings import PROJECT_DIR, get_settings

router = APIRouter()

type Fit = Literal["cover", "contain", "fill", "inside", "outside"]
type Size = tuple[int, int]

# The address names every operation, so what it answers never changes: a reload paints from the browser's copy.
_IMMUTABLE: Final = "public, max-age=31536000, immutable"
_FITS: Final = get_args(Fit.__value__)
_FORMATS: Final = {"jpg": "jpeg", "jpeg": "jpeg", "png": "png", "webp": "webp", "avif": "avif"}
# What `sharp` encodes with when the address names no quality.
_QUALITY: Final = {"jpeg": 80, "webp": 80, "avif": 50}
_LONG_NAMES: Final = {
    "width": "w",
    "height": "h",
    "resize": "s",
    "quality": "q",
    "format": "f",
    "background": "b",
}
_HEX_COLOR: Final = re.compile(r"(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})", re.IGNORECASE)


@dataclass(frozen=True, slots=True)
class Operations:
    width: int | None = None
    height: int | None = None
    fit: Fit = "cover"
    background: str = "black"
    quality: int | None = None
    format: str | None = None


def _refusal(operation: str) -> HttpError:
    return HttpError(400, status_text=f"Invalid image operation: {operation}")


def _whole_number(operation: str, value: str, limit: int | None = None) -> int:
    if not value.isascii() or not value.isdigit() or int(value) < 1 or (limit is not None and int(value) > limit):
        raise _refusal(operation)
    return int(value)


def parse_operations(text: str) -> Operations:
    """`w_320&f_webp` as what to do; `_` asks for nothing. An operation this server does not know is refused."""
    if text == "_":
        return Operations()
    asked: dict[str, str] = {}
    for part in re.split("[&,]", text):
        name, _, value = re.sub("[:=]", "_", part, count=1).partition("_")
        asked[_LONG_NAMES.get(name, name)] = unquote(value)

    width, height = (_whole_number(name, asked[name]) if name in asked else None for name in ("w", "h"))
    if "s" in asked:
        across, _, down = asked["s"].partition("x")
        width = _whole_number("s", across)
        height = _whole_number("s", down) if down else width
    if (fit := asked.get("fit", "cover")) not in _FITS:
        raise _refusal("fit")
    if (picture_format := asked.get("f")) is not None and picture_format not in _FORMATS:
        raise _refusal("f")
    background = asked.get("b", "black")
    if unknown := asked.keys() - {"w", "h", "s", "fit", "f", "b", "q"}:
        raise _refusal(min(unknown))
    return Operations(
        width=width,
        height=height,
        fit=cast(Fit, fit),
        background=f"#{background}" if _HEX_COLOR.fullmatch(background) else background,
        quality=_whole_number("q", asked["q"], limit=100) if "q" in asked else None,
        format=_FORMATS[picture_format] if picture_format else None,
    )


def _never_enlarged(source: Size, box: Size, fit: Fit) -> Size:
    """`box`, made smaller in its own proportions until the picture need not grow to fill it."""
    scales = (box[0] / source[0], box[1] / source[1])
    scale = min(scales) if fit == "contain" else max(scales)
    return box if scale <= 1 else (max(1, round(box[0] / scale)), max(1, round(box[1] / scale)))


def _scaled(source: Size, scale: float) -> Size:
    scale = min(scale, 1.0)
    return max(1, round(source[0] * scale)), max(1, round(source[1] * scale))


def resize(picture: Image.Image, wanted: Operations) -> Image.Image:
    width, height, source = wanted.width, wanted.height, picture.size
    if width is None and height is None:
        return picture
    if width is None or height is None:
        scale = width / source[0] if width is not None else cast(int, height) / source[1]
        return picture.resize(_scaled(source, scale), Image.Resampling.LANCZOS)
    if wanted.fit in ("inside", "outside"):
        choose = min if wanted.fit == "inside" else max
        return picture.resize(_scaled(source, choose(width / source[0], height / source[1])), Image.Resampling.LANCZOS)
    box = _never_enlarged(source, (width, height), wanted.fit)
    if wanted.fit == "fill":
        return picture.resize(box, Image.Resampling.LANCZOS)
    if wanted.fit == "cover":
        return ImageOps.fit(picture, box, Image.Resampling.LANCZOS)
    try:
        color = ImageColor.getcolor("#0000" if wanted.background == "transparent" else wanted.background, "RGBA")
    except ValueError as error:
        raise _refusal("b") from error
    inner = ImageOps.contain(picture, box, Image.Resampling.LANCZOS)
    framed = Image.new("RGBA", box, color)
    # Replaced and not blended, as `sharp` does: what is see-through in the picture stays so.
    framed.paste(inner.convert("RGBA"), ((box[0] - inner.width) // 2, (box[1] - inner.height) // 2))
    return framed


def render(file: Path, wanted: Operations) -> tuple[bytes, str]:
    """The picture as asked for, and its format."""
    try:
        with Image.open(file) as opened:
            source_format = (opened.format or "").lower()
            picture = opened.convert("RGBA" if opened.has_transparency_data else "RGB")
    except UnidentifiedImageError as error:
        raise HttpError(400, status_text="The file is no picture") from error
    kind = wanted.format or (source_format if source_format in _FORMATS else "jpeg")
    picture = resize(picture, wanted)
    if kind == "jpeg" and picture.mode != "RGB":
        opaque = Image.new("RGB", picture.size, "black")
        opaque.paste(picture, mask=picture.getchannel("A"))
        picture = opaque
    encoded = io.BytesIO()
    quality = wanted.quality or _QUALITY.get(kind)
    picture.save(encoded, kind.upper(), **({"quality": quality} if quality and kind in _QUALITY else {}))
    return encoded.getvalue(), kind


def _source_file(path: str) -> Path | None:
    """The public file at `path`: of the build, or, where nothing is built yet, of the app's sources."""
    for directory in (get_settings().browser_dir, PROJECT_DIR / "frontend" / "public"):
        root = directory.resolve()
        file = (root / path.lstrip("/")).resolve()
        if file.is_relative_to(root) and file.is_file():
            return file
    return None


@router.get("/_ipx/{operations}/{path:path}")
async def get_image(ctx: Ctx) -> Response:
    # Off the address as it was sent: an operation may hold an encoded `/` or `&`.
    operations, _, path = ctx.path.removeprefix("/_ipx/").partition("/")
    wanted = parse_operations(operations)
    file = _source_file(unquote(path))
    if file is None:
        raise HttpError(404, status_text=f"Resource not found: /{path}")

    modified = file.stat().st_mtime
    digest = hashlib.sha256(f"{modified}|{path}|{operations}".encode()).hexdigest()[:27]
    headers = {
        "cache-control": _IMMUTABLE,
        "content-security-policy": "default-src 'none'",
        "etag": f'W/"{digest}"',
        "last-modified": formatdate(modified, usegmt=True),
        "x-content-type-options": "nosniff",
    }
    if is_not_modified(ctx, headers):
        return Response(status_code=304, headers=headers)
    if file.suffix == ".svg":
        # A vector stays one, whatever format is asked for: it is sharp at any size.
        return Response(file.read_bytes(), headers=headers, media_type="image/svg+xml")
    data, kind = await asyncio.to_thread(render, file, wanted)
    return Response(data, headers=headers, media_type=f"image/{kind}")
