"""Copies the icon collections the storefront may draw into `app/data/icons`, one JSON file each.

    python scripts/copy_icons.py <node_modules with @iconify-json/*> <directory of the brand marks' SVG files>

Run it again after an update of the icon packages.
"""

import argparse
import re
from pathlib import Path
from typing import Any, Final

import orjson

TARGET: Final = Path(__file__).resolve().parent.parent / "app" / "data" / "icons"
COLLECTIONS: Final = (
    "ant-design",
    "circle-flags",
    "fa-solid",
    "fa6-solid",
    "heroicons",
    "heroicons-outline",
    "heroicons-solid",
    "lucide",
    "mdi",
    "unjs",
)
# Marks no package ships in their current official form: `i-brand-<file name>`.
BRAND: Final = "brand"
_KEPT: Final = ("prefix", "info", "lastModified", "icons", "aliases", "left", "top", "width", "height")

_SVG: Final = re.compile(r"<svg([^>]+)>(.+)</svg>", re.DOTALL)
_DEFS: Final = re.compile(r"<defs.*?</defs>", re.DOTALL)
_ATTRIBUTE: Final = re.compile(r'([\w:-]+)="([^"]*)"')


def icon_of_svg(text: str) -> dict[str, Any]:
    """An SVG file as an icon: its content, inside the paint its root element sets."""
    match = _SVG.search(text)
    if match is None:
        raise ValueError("not an SVG file")
    attributes = dict(_ATTRIBUTE.findall(match[1]))
    left, top, width, height = (float(part) for part in attributes["viewBox"].split())
    body = match[2].strip()
    paint = [f'{name}="{value}"' for name, value in attributes.items() if name.startswith(("fill", "stroke", "style"))]
    if paint:
        definitions = "".join(_DEFS.findall(body))
        body = f"{definitions}<g {' '.join(paint)}>{_DEFS.sub('', body).strip()}</g>"
    box = {"left": left, "top": top, "width": width, "height": height}
    return {**{name: int(value) if value.is_integer() else value for name, value in box.items()}, "body": body}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("node_modules", type=Path)
    parser.add_argument("brand", type=Path)
    options = parser.parse_args()

    TARGET.mkdir(parents=True, exist_ok=True)
    for name in COLLECTIONS:
        package = options.node_modules / "@iconify-json" / name
        collection = orjson.loads((package / "icons.json").read_bytes())
        # Who drew the icons and under which license they may be used stays with them.
        collection["info"] = orjson.loads((package / "info.json").read_bytes())
        kept = {key: collection[key] for key in _KEPT if key in collection}
        (TARGET / f"{name}.json").write_bytes(orjson.dumps(kept))
    marks = {file.stem: icon_of_svg(file.read_text(encoding="utf-8")) for file in sorted(options.brand.glob("*.svg"))}
    (TARGET / f"{BRAND}.json").write_bytes(orjson.dumps({"prefix": BRAND, "icons": marks}))


if __name__ == "__main__":
    main()
