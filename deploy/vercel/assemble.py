"""Puts what the online shop consists of into `deploy/vercel/site/`, the folder that is uploaded to Vercel.

    python deploy/vercel/assemble.py

Needs the built frontend (`npm run build` in `frontend/`). The folder is written anew each time, but for `.vercel/`,
where the Vercel CLI remembers the project.
"""

import json
import re
import shutil
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Final

HERE: Final = Path(__file__).parent
ROOT: Final = HERE.parent.parent
SITE: Final = HERE / "site"
KEPT: Final = {".vercel"}
PICTURES: Final = "media_stream-image"
# Where each part comes from, and its place in the folder. `files` is served by Vercel's own network and is in the
# container too, everything else but `memory` in the container alone.
PARTS: Final = {
    "frontend/dist/storefront/browser": "files",
    "deploy/vercel/demo_store/recording/pictures": f"files/{PICTURES}",
    "deploy/vercel/memory": "memory",
    "deploy/vercel/Dockerfile": "Dockerfile",
    "deploy/vercel/serve.py": "serve.py",
    "deploy/vercel/demo_store": "demo_store",
    "tools/mock-django/mock_django": "mock_django",
    "backend/app": "backend/app",
    "backend/openapi": "backend/openapi",
    "backend/requirements.txt": "backend/requirements.txt",
    "backend/scripts/compress_assets.py": "backend/scripts/compress_assets.py",
    "frontend/package.json": "frontend/package.json",
    "frontend/package-lock.json": "frontend/package-lock.json",
    "frontend/dist/storefront/server": "frontend/server",
    "LICENSE.md": "LICENSE.md",
}
# The compressed copies are made in the image.
SKIPPED: Final = shutil.ignore_patterns("__pycache__", ".*", "*.br", "*.gz", "*.map", "pictures")
# Vercel starts another container for a burst of calls, and a page has dozens of files: they must not reach one.
FILES: Final = (
    r"/:file((?:chunk|main|styles|worker)-[\w-]+\.(?:js|css))",
    r"/media/:file([\w-]+\.(?:svg|css|js|woff2))",
    r"/:folder(img|maps|vendor|platform-favicon|screenshots)/:rest(.*)",
)
YEAR: Final = "public, max-age=31536000, immutable"
# Where the containers run. The free plan has one place, and this is the nearest to whom the demo is for.
REGION: Final = "bom1"


def picture_routes() -> list[str]:
    """The addresses of the pictures that are there. One in another size is made by the container."""
    folder = SITE / "files" / PICTURES
    sizes: dict[tuple[str, str], set[str]] = defaultdict(set)
    originals: dict[str, set[str]] = defaultdict(set)
    for file in folder.rglob("*.*"):
        if not file.is_file():
            continue
        # media/demo/uploads/products/<name>.avif/512/436/cover/entropy/transparent/0/100.avif
        *above, kind, name, width, height, fit, position, background, trim, last = file.relative_to(folder).parts
        size = "/".join((width, height, fit, position, background, trim, last))
        sizes["/".join((*above, kind)), size].add(name)
        originals["/".join((*above, kind))].add(name)
    routes = []
    for (kind, size), names in sorted(sizes.items()):
        # The digest at the end of a name tells the photographs apart.
        some = "|".join(sorted(re.escape(name.rpartition("-")[2]) for name in names))
        which = r"[\w.-]+" if names == originals[kind] else rf"[\w-]+-(?:{some})"
        if "%" not in size:
            routes.append(f"/{PICTURES}/{kind}/:name({which})/{size.replace('.', chr(92) + '.')}")
    return routes


def settings() -> dict[str, Any]:
    """`vercel.json`: the files, the container for everything else, and the memory that only the container reaches."""
    files = [*FILES, *picture_routes()]
    headers = {
        "Cache-Control": YEAR,
        "Access-Control-Allow-Origin": "*",
        "Cross-Origin-Resource-Policy": "cross-origin",
    }
    memory = {"type": "service", "service": "memory", "format": "url", "env": "MEMORY_URL"}
    return {
        "$schema": "https://openapi.vercel.sh/vercel.json",
        "regions": [REGION],
        "services": {
            "files": {
                "root": "files/",
                "headers": [
                    {"source": "/(.*)", "headers": [{"key": name, "value": value} for name, value in headers.items()]}
                ],
            },
            "shop": {"runtime": "container", "root": ".", "entrypoint": "Dockerfile", "bindings": [memory]},
            "memory": {"root": "memory/", "framework": "fastapi", "entrypoint": "main:app"},
        },
        "rewrites": [
            *({"source": source, "destination": {"service": "files"}} for source in files),
            {"source": "/(.*)", "destination": {"service": "shop"}},
        ],
    }


def main() -> None:
    missing = [part for part in PARTS if not (ROOT / part).exists()]
    if missing:
        sys.exit(f"Not there: {', '.join(missing)}. Build the frontend first: `npm run build` in `frontend/`.")
    SITE.mkdir(exist_ok=True)
    for old in SITE.iterdir():
        if old.name not in KEPT:
            shutil.rmtree(old) if old.is_dir() else old.unlink()
    for part, place in PARTS.items():
        source, target = ROOT / part, SITE / place
        target.parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(source, target, ignore=SKIPPED)
        else:
            shutil.copy2(source, target)
    (SITE / "vercel.json").write_text(json.dumps(settings(), indent=2), encoding="utf-8")
    size = sum(file.stat().st_size for file in SITE.rglob("*") if file.is_file())
    print(f"{SITE}: {size // 2**20} MB")


if __name__ == "__main__":
    main()
