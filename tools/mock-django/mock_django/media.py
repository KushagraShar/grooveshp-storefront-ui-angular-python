"""Pictures without the network: a drawing for every path, in the size and format asked for."""

import colorsys
import hashlib
from functools import lru_cache
from io import BytesIO
from pathlib import PurePosixPath

from PIL import Image, ImageDraw, ImageFont

# Where the API says that a file lies: the folder of the store's schema. The storefront sends no other path to the media
# service. All the mock's stores share one stock, and so one folder.
UPLOADS = "media/grooveshop/uploads"
DEFAULT_SIZE = (1200, 900)
MAX_SIDE = 2560
FORMATS = {"avif": "AVIF", "webp": "WEBP", "jpg": "JPEG", "jpeg": "JPEG", "png": "PNG", "gif": "GIF"}
QUALITY = 70


def parse_stream_path(path: str) -> tuple[str, int, int, str]:
    """`{source}/{width}/{height}/{fit}/{position}/{background}/{trim}/{quality}.{format}` of the media stream."""
    *source, width, height, _fit, _position, _background, _trim, last = path.split("/")
    kind = last.rpartition(".")[2]
    return "/".join(source), _side(width), _side(height), kind if kind in FORMATS else "webp"


def _side(text: str) -> int:
    try:
        return max(0, min(int(float(text)), MAX_SIDE))
    except ValueError:
        return 0


def dimensions(width: int, height: int, source: str) -> tuple[int, int]:
    """The size to draw: a side that is left out follows from the source's own shape."""
    square = "/products/" in source or "/users/" in source
    full = (1200, 1200) if square else (1600, 900) if "/blog/" in source or "/builder/" in source else DEFAULT_SIZE
    if not width and not height:
        return full
    ratio = full[0] / full[1]
    return width or round(height * ratio), height or max(1, round(width / ratio))


@lru_cache(maxsize=512)
def draw(source: str, width: int, height: int, kind: str) -> bytes:
    """Two shades and a circle in a colour of the path's own, under the name of the file."""
    digest = hashlib.sha256(source.encode()).digest()
    hue = digest[0] / 256
    base, light, dark = (_shade(hue, lightness) for lightness in (0.72, 0.84, 0.3))
    image = Image.new("RGB", (width, height), base)
    canvas = ImageDraw.Draw(image)
    canvas.polygon([(0, height), (width, height * (0.35 + digest[1] / 640)), (width, height)], fill=light)
    radius = min(width, height) * 0.28
    centre = (width * 0.5, height * 0.44)
    canvas.ellipse([centre[0] - radius, centre[1] - radius, centre[0] + radius, centre[1] + radius], fill=dark)
    label = PurePosixPath(source).stem.replace("-", " ")
    size = max(9, min(width // 14, height // 10))
    canvas.text((width / 2, height * 0.86), label, fill=dark, font=ImageFont.load_default(size), anchor="mm")
    output = BytesIO()
    options = {} if kind in ("png", "gif") else {"quality": QUALITY}
    image.save(output, FORMATS[kind], **options)
    return output.getvalue()


def _shade(hue: float, lightness: float) -> tuple[int, int, int]:
    red, green, blue = colorsys.hls_to_rgb(hue, lightness, 0.45)
    return round(red * 255), round(green * 255), round(blue * 255)


def size_of(content: bytes) -> tuple[int, int]:
    with Image.open(BytesIO(content)) as image:
        return image.size
