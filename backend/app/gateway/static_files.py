"""The files of the build: the Angular app's own, the public ones and the API documents.

They are answered before anything else, without looking a store up, so nothing of a store's brand may be among them.
"""

import mimetypes
from collections.abc import Iterator
from dataclasses import dataclass
from email.utils import formatdate
from pathlib import Path
from typing import Final

from starlette.datastructures import Headers
from starlette.responses import FileResponse, Response

from app.core.cached_route import is_not_modified
from app.core.context import RequestContext
from app.settings import BACKEND_DIR, get_settings
from app.shared.constants.http import ORIGIN_ONLY_CACHE_HEADERS

_PUSH_WORKER_PATH: Final = "/push-sw.js"
_IMMUTABLE: Final = "public, max-age=31536000, immutable"
_YEAR: Final = "public, max-age=31536000"

# Replaced in place by a release or a merchant's brand change, so not immutable.
_YEAR_PREFIXES: Final = ("/platform-favicon/", "/img/", "/screenshots/")
_IMMUTABLE_PREFIXES: Final = ("/maps/fonts/",)
# The build puts a hash of the content in these names.
_CODE_EXTENSIONS: Final = (".css", ".js", ".woff", ".woff2")
_IMMUTABLE_EXTENSIONS: Final = (
    *_CODE_EXTENSIONS,
    *(".png", ".jpg", ".jpeg", ".gif", ".avif", ".webp", ".svg", ".ico"),
)
_API_DOCUMENTS_BASE: Final = "/openapi/"
_API_DOCUMENTS_CACHE: Final = "public, max-age=3600, immutable"

# The best encoding first, with the suffix of the file it was compressed to beside the original.
_ENCODINGS: Final = (("br", ".br"), ("gzip", ".gz"))
_TYPES: Final = {
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".yml": "text/yaml",
    ".woff2": "font/woff2",
    ".pbf": "application/x-protobuf",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".svg": "image/svg+xml",
    ".ico": "image/vnd.microsoft.icon",
}


def cache_headers_of(path: str) -> dict[str, str]:
    """Who may keep the file at `path`, and for how long."""
    if path == _PUSH_WORKER_PATH:
        # A browser that asks for it again must get the release that is live.
        return ORIGIN_ONLY_CACHE_HEADERS
    if path.startswith(_API_DOCUMENTS_BASE):
        return {"cache-control": _API_DOCUMENTS_CACHE}
    if path.startswith(_YEAR_PREFIXES):
        return {"cache-control": _YEAR}
    if path.endswith(_IMMUTABLE_EXTENSIONS) or path.startswith(_IMMUTABLE_PREFIXES):
        # The build links its scripts and styles with `crossorigin`: drawn into another origin (an accessibility
        # report) they need the header, and they are the same for everyone.
        cors = {"access-control-allow-origin": "*"} if path.endswith(_CODE_EXTENSIONS) else {}
        return {"cache-control": _IMMUTABLE, **cors}
    return {}


@dataclass(frozen=True, slots=True)
class _Asset:
    file: Path
    headers: dict[str, str]
    # The compressed copies, by encoding.
    variants: dict[str, Path]


def _files_under(directory: Path) -> Iterator[tuple[str, Path]]:
    if directory.is_dir():
        for file in directory.rglob("*"):
            if file.is_file():
                yield f"/{file.relative_to(directory).as_posix()}", file


def _type_of(file: Path) -> str:
    kind = _TYPES.get(file.suffix) or mimetypes.guess_type(file.name)[0] or "application/octet-stream"
    return f"{kind}; charset=utf-8" if kind.startswith("text/") and ";" not in kind else kind


def _asset_of(path: str, file: Path) -> _Asset:
    stat = file.stat()
    variants = {
        encoding: copy for encoding, suffix in _ENCODINGS if (copy := file.with_name(file.name + suffix)).is_file()
    }
    headers = {
        "content-type": _type_of(file),
        "etag": f'"{stat.st_size:x}-{stat.st_mtime_ns // 1_000_000:x}"',
        "last-modified": formatdate(stat.st_mtime, usegmt=True),
        **cache_headers_of(path),
        **({"vary": "Accept-Encoding"} if variants else {}),
    }
    return _Asset(file, headers, variants)


class StaticFiles:
    """An index of the files, made once: what is not in it costs a request one look-up."""

    def __init__(self) -> None:
        compressed = tuple(suffix for _, suffix in _ENCODINGS)
        self._assets = {
            path: _asset_of(path, file)
            for path, file in _files_under(get_settings().browser_dir)
            # The documents are pages, which the gateway answers.
            if not path.endswith((".html", *compressed))
        }
        self._assets |= {
            path: _asset_of(path, file)
            for name, file in _files_under(BACKEND_DIR / "openapi")
            if (path := f"{_API_DOCUMENTS_BASE}{name.removeprefix('/')}")
        }

    def answer(self, ctx: RequestContext) -> Response | None:
        """The file at the request's address, or `None` where there is none."""
        if ctx.method not in ("GET", "HEAD"):
            return None
        asset = self._assets.get(ctx.request.scope["path"])
        if asset is None:
            return None
        if is_not_modified(ctx, asset.headers):
            return Response(status_code=304, headers=asset.headers)
        encoding = _accepted_encoding(ctx.headers, asset)
        if encoding is None:
            return FileResponse(asset.file, headers=asset.headers)
        return FileResponse(asset.variants[encoding], headers={**asset.headers, "content-encoding": encoding})


def _accepted_encoding(headers: Headers, asset: _Asset) -> str | None:
    accepted = {part.partition(";")[0].strip() for part in headers.get("accept-encoding", "").split(",")}
    return next((encoding for encoding, _ in _ENCODINGS if encoding in asset.variants and encoding in accepted), None)
