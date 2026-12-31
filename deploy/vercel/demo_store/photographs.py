"""The store's photographs: the sizes its pages ask for as the platform made them, and any other made here."""

import os
from functools import lru_cache
from io import BytesIO
from pathlib import Path, PurePosixPath
from urllib.parse import quote

from fastapi import APIRouter, Response
from fastapi.responses import FileResponse
from PIL import Image, ImageOps

from mock_django.media import FORMATS, dimensions, draw, parse_stream_path

from .recording import FOLDER, PHOTOGRAPHS

router = APIRouter()
UPLOADS = "media/demo/uploads/"
MADE = Path(os.environ.get("PICTURES", FOLDER / "pictures"))
# A picture's address names its size, and an upload never changes: whoever has it may keep it.
HEADERS = {
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff",
}
QUALITY = 60


@router.get("/media_stream-image/{path:path}")
def sized_photograph(path: str) -> Response:
    made = _inside(MADE, quote(path))
    if made:
        return FileResponse(made, media_type=_mime(made.suffix.lstrip(".")), headers=HEADERS)
    source, width, height, kind = parse_stream_path(path)
    contain = "/contain/" in path
    return Response(_sized(source, width, height, kind, contain), media_type=_mime(kind), headers=HEADERS)


@router.get("/media/{path:path}")
def photograph(path: str) -> Response:
    file = _original(f"media/{path}")
    if file:
        return FileResponse(file, media_type=_mime(file.suffix.lstrip(".")), headers=HEADERS)
    return Response(_drawing(f"media/{path}", 0, 0, "webp"), media_type="image/webp", headers=HEADERS)


def _inside(folder: Path, path: str) -> Path | None:
    """The file of this name in the folder, and none outside of it."""
    file = (folder / path).resolve()
    return file if file.is_relative_to(folder.resolve()) and file.is_file() else None


def _original(source: str) -> Path | None:
    return _inside(PHOTOGRAPHS, source.removeprefix(UPLOADS)) if source.startswith(UPLOADS) else None


@lru_cache(maxsize=128)
def _sized(source: str, width: int, height: int, kind: str, contain: bool) -> bytes:
    file = _original(source)
    if file is None:
        return _drawing(source, width, height, kind)
    with Image.open(file) as opened:
        ratio = opened.width / opened.height
        size = (width or round((height or opened.height) * ratio), height or round((width or opened.width) / ratio))
        fit = ImageOps.contain if contain else ImageOps.fit
        image = fit(opened.convert("RGBA" if kind in ("png", "gif") else "RGB"), size)
    output = BytesIO()
    image.save(output, FORMATS[kind], **({} if kind in ("png", "gif") else {"quality": QUALITY}))
    return output.getvalue()


def _drawing(source: str, width: int, height: int, kind: str) -> bytes:
    """What a visitor uploads is not kept: a drawing stands in its place."""
    return draw(source, *dimensions(width, height, f"/{source}"), kind)


def _mime(kind: str) -> str:
    return f"image/{'jpeg' if kind == 'jpg' else PurePosixPath(kind).name}"
