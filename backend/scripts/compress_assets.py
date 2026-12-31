"""Compresses the text files of a build once (`.br` and `.gz` beside each), for the gateway to send as they are.

python scripts/compress_assets.py <frontend/dist/storefront/browser>
"""

import argparse
import gzip
from pathlib import Path
from typing import Final

import brotli

_TEXT: Final = frozenset({".js", ".mjs", ".css", ".json", ".svg", ".txt", ".xml", ".pbf", ".webmanifest"})
# Below it the headers of a compressed answer eat what it saves.
_MIN_BYTES: Final = 1024


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("directory", type=Path)
    directory: Path = parser.parse_args().directory

    files = [file for file in directory.rglob("*") if file.suffix in _TEXT and file.stat().st_size >= _MIN_BYTES]
    for file in files:
        content = file.read_bytes()
        file.with_name(f"{file.name}.br").write_bytes(brotli.compress(content, quality=11))
        file.with_name(f"{file.name}.gz").write_bytes(gzip.compress(content, compresslevel=9, mtime=0))
    print(f"Compressed {len(files)} files under {directory}")


if __name__ == "__main__":
    main()
