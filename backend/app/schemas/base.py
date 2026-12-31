"""What every model of a JSON body shares, and the string formats the API uses.

The models behave as the Zod schemas of the source do: keys the schema does not know are dropped, types are strict
(`"1"` is no number), and a date or a decimal stays the string it was sent as. A key that may be left out is
`Opt[...] = MISSING`: left out it stays out of the result, and `null` is refused unless the type allows it.
"""

from typing import Annotated, Any, Final
from urllib.parse import urlsplit

from pydantic import MISSING, AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

__all__ = ["MISSING", "CoercedInt", "Email", "IsoDate", "IsoDateTime", "Opt", "Url", "Uuid", "WireModel"]

type Opt[T] = T | MISSING
"""A key that may be absent (Zod's `.optional()`): always with `= MISSING`."""


class WireModel(BaseModel):
    """A JSON object of the API. The attribute names are the names on the wire."""

    model_config = ConfigDict(
        extra="ignore",
        strict=True,
        populate_by_name=True,
        # Built at the first use: the API has some two thousand models and one process uses a fraction of them.
        defer_build=True,
        # A schema may name a key `copy` or `json`; nothing here reads those methods of `BaseModel`.
        protected_namespaces=(),
    )


# Zod 4's own patterns (`zod/v4/core/regexes`), so what passes there passes here.
_DATE: Final = (
    r"(?:(?:[0-9][0-9][2468][048]|[0-9][0-9][13579][26]|[0-9][0-9]0[48]|[02468][048]00|[13579][26]00)-02-29"
    r"|[0-9]{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12][0-9]|3[01])|(?:0[469]|11)-(?:0[1-9]|[12][0-9]|30)"
    r"|(?:02)-(?:0[1-9]|1[0-9]|2[0-8])))"
)
# RFC 3339 mandates the seconds wherever the time carries an offset.
_TIME: Final = r"(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\.[0-9]+)?"
_OFFSET: Final = r"(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])"
# The schemes whose URL has a host, by the URL standard.
_SPECIAL_SCHEMES: Final = ("http", "https", "ws", "wss", "ftp")
_EMAIL: Final = r"(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}"


def _check_url(value: str) -> str:
    """What `new URL()` takes: a scheme, and a host where the scheme has one. Blanks around it are dropped."""
    value = value.strip()
    try:
        parts = urlsplit(value)
        _ = parts.port
    except ValueError as error:
        raise ValueError("Invalid URL") from error
    if not parts.scheme or (parts.scheme in _SPECIAL_SCHEMES and not (parts.netloc or parts.path).strip("/")):
        raise ValueError("Invalid URL")
    return value


IsoDate = Annotated[str, StringConstraints(pattern=rf"^{_DATE}$")]
IsoDateTime = Annotated[str, StringConstraints(pattern=rf"^{_DATE}T{_TIME}{_OFFSET}$")]
Uuid = Annotated[
    str,
    StringConstraints(
        pattern=r"^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}"
        r"|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
    ),
]
Email = Annotated[str, StringConstraints(pattern=rf"^{_EMAIL}$")]
Url = Annotated[str, AfterValidator(_check_url)]
# Zod's `z.coerce.bigint()`: a 64-bit number may come as the digits of one.
CoercedInt = Annotated[int, Field(strict=False)]
JsonObject = dict[str, Any]
