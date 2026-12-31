"""The queries of the text routes."""

import warnings
from typing import Annotated

from pydantic import StringConstraints

from app.schemas.base import MISSING, Opt, WireModel

# `schema` is the key on the wire. It hides a deprecated method of `BaseModel` that nothing here calls.
warnings.filterwarnings("ignore", message='Field name "schema"', category=UserWarning)

# A store's schema name: an identifier, as a database schema is, and no more. The value only picks one of the
# catalogue's views, and a name the build has no view for means the default one.
TextSchema = Annotated[str, StringConstraints(pattern=r"^[A-Za-z_][0-9A-Za-z_]{0,62}$")]


class TextCatalogueQuery(WireModel):
    """The store whose texts to list; without it, every text of the build."""

    schema: Opt[TextSchema] = MISSING  # type: ignore[assignment]
