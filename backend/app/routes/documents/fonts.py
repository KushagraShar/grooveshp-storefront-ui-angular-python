"""`/_fonts/<file>`: the font files a store's theme names (`app/builder/theme_head.py`)."""

import re
from typing import Final

from fastapi import APIRouter
from starlette.responses import FileResponse

from app.core.exceptions import HttpError
from app.shared.data_files import DATA_DIR

router = APIRouter()

_FONTS_DIR: Final = DATA_DIR / "fonts"
_FONT_FILE: Final = re.compile(r"[\w.-]+\.woff2", re.ASCII)


@router.get("/_fonts/{name}")
async def font(name: str) -> FileResponse:
    file = _FONTS_DIR / name
    if not _FONT_FILE.fullmatch(name) or not file.is_file():
        raise HttpError(404, status_text="Not Found")
    # The name holds a hash of the content. The pages load fonts with `crossorigin`, so another origin that draws one
    # (an accessibility report) needs the header.
    headers = {"cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*"}
    return FileResponse(file, media_type="font/woff2", headers=headers)
