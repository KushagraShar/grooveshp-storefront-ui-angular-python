"""The Content-Security-Policy of every HTML answer: one pure function, used by `app/middleware/csp.py`.

With a per-request nonce and `'strict-dynamic'` where the page is rendered for one visitor, and without (`nonce=None`)
where it is replayed from the cache: its inline scripts then depend on `'unsafe-inline'` staying effective, which a
policy that mentions a nonce or a hash would switch off.
"""

from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Final, Literal
from urllib.parse import urlsplit

# Who may frame a page: nobody, the store's own pages (the editor's preview for a live staff session), or any HTTPS site
# (a token-gated share preview). Decided in one place, `builder_framing` (`app/builder/session.py`).
type CspFrameAncestors = Literal["none", "self", "https"]

_FRAME_ANCESTORS_SOURCE: Final = {"none": "'none'", "self": "'self'", "https": "https:"}

# Google's sign-in library: what the page loads and the one script the policy names for it.
GSI_CLIENT_SCRIPT: Final = "https://accounts.google.com/gsi/client"

# The origins an embedded video is framed from: a YouTube one only ever from the host that sets no cookies.
EMBED_FRAME_ORIGINS: Final = ("https://www.youtube-nocookie.com", "https://player.vimeo.com")

# Google Signals' remarketing pixel. Its country domain follows the visitor.
_GOOGLE_ADS: Final = ("https://www.google.com", "https://www.google.gr")
# Conversions and remarketing ride the gtag.js the GA4 id loads: Google's documented hosts for these tags.
_GOOGLE_CONVERSION: Final = (
    "https://pagead2.googlesyndication.com",
    "https://www.googleadservices.com",
    "https://googleads.g.doubleclick.net",
)
_GOOGLE_MEASUREMENT: Final = ("https://ad.doubleclick.net", "https://stats.g.doubleclick.net")
# Elements starts frames on sibling origins; 3-D Secure, which most card payments in the EU ask for, runs on `hooks`.
_STRIPE_SCRIPT: Final = ("https://js.stripe.com", "https://*.js.stripe.com")
_TURNSTILE: Final = "https://challenges.cloudflare.com"


@dataclass(frozen=True, slots=True, kw_only=True)
class CspOptions:
    frame_ancestors: CspFrameAncestors
    # Relaxations of a development server: a plain http/ws upstream.
    dev: bool = False
    nonce: str | None = None
    # The platform's public origins. The internal upstream (`DJANGO_URL`) must never appear here: no browser calls it.
    media_stream_origin: str = ""
    static_origin: str = ""
    maps_tile_json_url: str = ""
    django_host_name: str = "localhost"
    # The store's own hosts. Its API host REPLACES the platform's, which may be another store's; the asset hosts add up.
    tenant_api_domain: str | None = None
    tenant_assets_domain: str | None = None
    tenant_static_domain: str | None = None
    # A vendor's origins are listed only while the store has an id with it.
    meta_pixel_id: str | None = None
    tiktok_pixel_id: str | None = None
    openai_pixel_id: str | None = None
    clarity_project_id: str | None = None
    google_gsi_enabled: bool = False
    # The store's own additions to script, image, connect and frame sources.
    tenant_sources: Sequence[str] = field(default_factory=tuple)


@dataclass(frozen=True, slots=True)
class _Vendor:
    """What one third party needs of the policy."""

    script: tuple[str, ...] = ()
    style: tuple[str, ...] = ()
    img: tuple[str, ...] = ()
    connect: tuple[str, ...] = ()
    frame: tuple[str, ...] = ()
    form: tuple[str, ...] = ()


# `fbevents.js` probes in a hidden frame and posts a form when an event is too long for a beacon.
_META: Final = _Vendor(
    script=("https://connect.facebook.net",),
    img=("https://www.facebook.com", "https://*.facebook.com"),
    connect=("https://www.facebook.com", "https://*.facebook.com"),
    frame=("https://www.facebook.com",),
    form=("https://www.facebook.com",),
)
# Beacons may be sent on to a regional host.
_TIKTOK: Final = _Vendor(
    script=("https://analytics.tiktok.com",),
    img=("https://analytics.tiktok.com", "https://*.tiktok.com"),
    connect=("https://analytics.tiktok.com", "https://*.tiktok.com"),
)
_OPENAI: Final = _Vendor(script=("https://bzrcdn.openai.com",), connect=("https://bzrcdn.openai.com",))
_CLARITY_ORIGINS: Final = ("https://*.clarity.ms", "https://c.bing.com")
_CLARITY: Final = _Vendor(script=_CLARITY_ORIGINS, img=_CLARITY_ORIGINS, connect=_CLARITY_ORIGINS)
# Exactly Google's set for this library, the parent path where they advise against listing endpoints.
_GSI: Final = _Vendor(
    script=(GSI_CLIENT_SCRIPT,),
    style=("https://accounts.google.com/gsi/style",),
    connect=("https://accounts.google.com/gsi/",),
    frame=("https://accounts.google.com/gsi/",),
)


def _origin_of(url: str) -> list[str]:
    """The origin of a URL, or nothing for a text that is none."""
    parts = urlsplit(url)
    return [f"{parts.scheme}://{parts.netloc}"] if parts.scheme and parts.netloc else []


def _is_safe_tenant_source(source: str) -> bool:
    """No other scheme is taken from a store's row (`data:`, `blob:`, `http:`): it could only weaken the policy."""
    return source.startswith(("https://", "wss://", "http://localhost"))


def _directive(name: str, *sources: str | Sequence[str]) -> str:
    """A directive with its sources, each named once."""
    flat = [part for source in sources for part in ([source] if isinstance(source, str) else source)]
    return " ".join([name, *dict.fromkeys(part for part in flat if part)])


def build_csp_directives(options: CspOptions) -> list[str]:
    vendors = [
        vendor
        for vendor, is_on in (
            (_GSI, options.google_gsi_enabled),
            (_META, options.meta_pixel_id),
            (_TIKTOK, options.tiktok_pixel_id),
            (_OPENAI, options.openai_pixel_id),
            (_CLARITY, options.clarity_project_id),
        )
        if is_on
    ]
    tenant = [source for source in options.tenant_sources if _is_safe_tenant_source(source)]
    assets = [
        options.media_stream_origin,
        options.static_origin,
        *(f"https://{domain}" for domain in (options.tenant_assets_domain, options.tenant_static_domain) if domain),
    ]
    api_host = options.tenant_api_domain or options.django_host_name
    http, ws = ("http", "ws") if options.dev else ("https", "wss")
    # Every browser takes the strongest form it knows: CSP3 the nonce, and what a script that has it loads; CSP2 the
    # nonce and the hosts; CSP1 the hosts and 'unsafe-inline'.
    trusted = [f"'nonce-{options.nonce}'", "'strict-dynamic'"] if options.nonce else []

    return [
        "default-src 'self'",
        _directive(
            "script-src",
            ["'self'", "'unsafe-inline'", "https://www.googletagmanager.com", "https://www.google-analytics.com"],
            _GOOGLE_CONVERSION,
            _STRIPE_SCRIPT,
            _TURNSTILE,
            *(vendor.script for vendor in vendors),
            tenant,
            trusted,
        ),
        _directive(
            "style-src",
            ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            *(vendor.style for vendor in vendors),
        ),
        _directive(
            "img-src",
            ["'self'", "data:", "blob:"],
            assets,
            ["https://www.googletagmanager.com", "https://*.google-analytics.com"],
            _GOOGLE_ADS,
            _GOOGLE_CONVERSION,
            _GOOGLE_MEASUREMENT,
            *(vendor.img for vendor in vendors),
            tenant,
        ),
        "font-src 'self' https://fonts.gstatic.com",
        # The map draws in a worker of our own origin, named so that it does not hinge on script-src's fallback.
        "worker-src 'self'",
        _directive(
            "connect-src",
            "'self'",
            assets,
            f"{http}://{api_host}",
            [
                "https://*.google-analytics.com",
                "https://analytics.google.com",
                "https://*.analytics.google.com",
            ],
            _GOOGLE_ADS,
            _GOOGLE_CONVERSION,
            _GOOGLE_MEASUREMENT,
            "https://api.stripe.com",
            # The map's worker reads its tiles from the platform's maps host.
            _origin_of(options.maps_tile_json_url),
            f"{ws}://{api_host}",
            *(vendor.connect for vendor in vendors),
            tenant,
        ),
        _directive(
            "frame-src",
            "'self'",
            _STRIPE_SCRIPT,
            "https://hooks.stripe.com",
            _TURNSTILE,
            EMBED_FRAME_ORIGINS,
            *(vendor.frame for vendor in vendors),
            tenant,
        ),
        "object-src 'none'",
        "base-uri 'self'",
        _directive("form-action", "'self'", *(vendor.form for vendor in vendors)),
        f"frame-ancestors {_FRAME_ANCESTORS_SOURCE[options.frame_ancestors]}",
    ]
