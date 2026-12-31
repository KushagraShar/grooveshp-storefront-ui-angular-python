"""The addresses of a store's pictures on the Media Stream service, which resizes them."""

import re
from dataclasses import dataclass
from typing import Final
from urllib.parse import quote, unquote, urlsplit

_DEFAULT_PATH: Final = "/media_stream-image"
# "The highest the service allows": it caps the quality of an AVIF itself, before it names its cache entry, so the cap
# is the one place that decides and can change without a release of the storefront.
MEDIA_STREAM_AVIF_QUALITY: Final = 100

_PROTOCOL: Final = re.compile(r"^[\s\w+.-]{2,}:[/\\]{1,2}")
_ORIGIN: Final = re.compile(r"^[a-z][a-z\d+.-]*://[^/]+", re.IGNORECASE)
_HEX_COLOR: Final = re.compile(r"(?:[0-9A-F]{3}|[0-9A-F]{6}|[0-9A-F]{8})")
_BROKEN_ESCAPE: Final = re.compile(r"%(?![0-9A-Fa-f]{2})")
# What `encodeURIComponent` leaves as it is, besides letters, digits and `_.-~`.
_KEPT_CHARACTERS: Final = "!*'()"


@dataclass(frozen=True, slots=True, kw_only=True)
class MediaStreamVariant:
    """Every segment of a picture's address after its path. The service answers 404 to an address without one of them.

    `0` for the width or the height leaves that side as it comes out.
    """

    width: int
    height: int
    fit: str
    position: str
    background: str
    trim_threshold: int
    quality: int
    format: str


# The picture of a product every search surface is given: the sitemap's, the structured data's, and, by the agent
# gateway (`FEED_IMAGE_URL_TEMPLATE`), the catalogue feeds'. One address for all of them, as Google asks.
SEARCH_IMAGE_VARIANT: Final = MediaStreamVariant(
    width=1000,
    height=1000,
    fit="contain",
    position="center",
    background="#FFFFFF",
    trim_threshold=5,
    quality=85,
    format="jpeg",
)


def media_stream_base_url(assets_domain: str | None, configured_url: str) -> str:
    """The service's address for one store: its own `assetsDomain` on the service's fixed path, else the platform's."""
    if not assets_domain:
        return configured_url
    is_absolute = configured_url.startswith(("http://", "https://"))
    path = (urlsplit(configured_url).path or "/") if is_absolute else configured_url
    return f"https://{assets_domain}{path or _DEFAULT_PATH}"


def _background_segment(background: str) -> str:
    """`transparent`, or a colour as upper-case `#RRGGBB` or `#RRGGBBAA`.

    The service turns anything it does not know into white without a word, so such a value is refused here.
    """
    known = {"transparent": "transparent", "black": "#000000", "white": "#FFFFFF"}.get(background.lower())
    if known:
        return known
    color = background.removeprefix("#").upper()
    if not _HEX_COLOR.fullmatch(color):
        raise ValueError(f'Invalid Media Stream background "{background}"')
    return f"#{''.join(digit * 2 for digit in color) if len(color) == 3 else color}"


def _encoded_segment(segment: str) -> str:
    """Percent-encoded exactly once, whether it came encoded or not."""
    try:
        decoded = segment if _BROKEN_ESCAPE.search(segment) else unquote(segment, errors="strict")
    except UnicodeDecodeError:
        decoded = segment
    return quote(decoded, safe=_KEPT_CHARACTERS)


def build_media_stream_image_url(base_url: str, src: str, variant: MediaStreamVariant) -> str:
    """The one builder of a picture's address. An absolute `src` keeps its own origin.

    The segments are encoded, so a Greek file name reaches crawlers and the service as a valid URL.
    """
    quality = MEDIA_STREAM_AVIF_QUALITY if variant.format == "avif" else variant.quality
    segments = (
        str(variant.width),
        str(variant.height),
        variant.fit,
        variant.position,
        _background_segment(variant.background),
        str(variant.trim_threshold),
        f"{quality}.{variant.format}",
    )
    picture = src if _PROTOCOL.match(src) or not base_url else f"{base_url.rstrip('/')}/{src.removeprefix('/')}"
    url = "/".join((picture.rstrip("/"), *segments))
    match = _ORIGIN.match(url)
    origin = match[0] if match else ""
    return origin + "/".join(_encoded_segment(segment) for segment in url[len(origin) :].split("/"))
