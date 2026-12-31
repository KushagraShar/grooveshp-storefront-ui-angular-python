"""What a newsletter form sends: Django's request without the consent sentence, which the server adds itself."""

from typing import Annotated

from pydantic import Field

from app.schemas.base import MISSING, Email, Opt, WireModel


class NewsletterFormBody(WireModel):
    email: Annotated[Email, Field(max_length=254)]
    consent: bool
    topic: Opt[Annotated[int, Field(ge=1)]] = MISSING
