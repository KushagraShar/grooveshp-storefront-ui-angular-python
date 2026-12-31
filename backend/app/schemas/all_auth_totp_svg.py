"""`GET account/authenticators/totp/svg` for a shopper with no authenticator: Django's own TOTP setup view.

Like allauth's TOTP status it is a 404 that carries what to enrol with, plus the QR code as an SVG. allauth's document
describes only the 200 for a shopper who has one, so this body is written here.
"""

from typing import Literal

from app.schemas.base import MISSING, Opt, WireModel


class TotpSvgMeta(WireModel):
    secret: Opt[str] = MISSING
    totp_url: Opt[str] = MISSING
    totp_svg: Opt[str] = MISSING
    totp_svg_data_uri: Opt[str] = MISSING


class TotpSvgSetup(WireModel):
    meta: TotpSvgMeta
    status: Literal[404]
