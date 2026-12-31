"""What the cookie banner reports: that it was shown, or what the visitor decided."""

from typing import Annotated, Literal

from pydantic import Field

from app.schemas.base import WireModel


class BannerShown(WireModel):
    event: Literal["banner_shown"]


class ConsentDecision(WireModel):
    event: Literal["consent_decision"]
    decision: Literal["accept_all", "accept_partial", "decline_all"]
    enabledIds: Annotated[list[Annotated[str, Field(min_length=1, max_length=64)]], Field(max_length=32)]


CookieConsentEventBody = Annotated[BannerShown | ConsentDecision, Field(discriminator="event")]
