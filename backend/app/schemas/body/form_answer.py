"""The bodies of the store's own forms."""

from typing import Literal

from app.schemas.base import WireModel
from app.schemas.django import CreateFormAnswerBody


class FormAnswersFull(WireModel):
    """The one 5xx of `POST /api/v1/forms/answers` that is an answer: the store can keep no more.

    Its body reaches the page; any other's does not.
    """

    detail: str
    code: Literal["form_answers_full"]


class FormAnswerSent(CreateFormAnswerBody):
    """What the page sends: the answer as Django takes it, and which customer typed it (none for a guest).

    `customer` goes no further than the route.
    """

    customer: int | None
