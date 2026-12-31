"""`POST /api/texts/validate`: one text a store wrote, to check against the catalogue."""

from typing import Annotated, Final

from pydantic import Field

from app.schemas.base import MISSING, Opt, WireModel
from app.schemas.text_schema import TextSchema
from app.shared.i18n.locales import SupportedLocale

# The route is public, so what it compiles has a bound; the longest default of the catalogue is under 400 characters.
TEXT_VALUE_MAX_LENGTH: Final = 2000


class TextValidateBody(WireModel):
    """With `schema`, the text must belong to a component that store renders (`unknown_key` otherwise)."""

    namespace: Annotated[str, Field(min_length=1)]
    key: Annotated[str, Field(min_length=1)]
    locale: SupportedLocale
    value: Annotated[str, Field(max_length=TEXT_VALUE_MAX_LENGTH)]
    schema: Opt[TextSchema] = MISSING  # type: ignore[assignment]
