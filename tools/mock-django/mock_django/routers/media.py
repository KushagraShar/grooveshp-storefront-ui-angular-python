"""The media service and the static files: every path answers a picture."""

from pathlib import PurePosixPath

from fastapi import APIRouter, Response

from ..media import FORMATS, dimensions, draw, parse_stream_path

router = APIRouter()
HEADERS = {"Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*"}


@router.get("/media_stream-image/{path:path}")
def streamed_image(path: str) -> Response:
    source, width, height, kind = parse_stream_path(path)
    return _picture(source, width, height, kind)


@router.get("/media/{path:path}")
@router.get("/static/{path:path}")
def stored_image(path: str) -> Response:
    kind = PurePosixPath(path).suffix.lstrip(".").lower()
    return _picture(path, 0, 0, kind if kind in FORMATS else "png")


def _picture(source: str, width: int, height: int, kind: str) -> Response:
    content = draw(source, *dimensions(width, height, f"/{source}"), kind)
    return Response(content, media_type=f"image/{'jpeg' if kind == 'jpg' else kind}", headers=HEADERS)
