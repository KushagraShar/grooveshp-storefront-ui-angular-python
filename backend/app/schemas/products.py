"""The queries of the product routes that Django's document does not describe."""

from pydantic import ConfigDict

from app.schemas.base import MISSING, Opt, WireModel


class AttributesQuery(WireModel):
    languageCode: Opt[str] = MISSING


class ProductCategoriesQuery(WireModel):
    """Whatever else the caller names is a filter of Django's and goes through as it is."""

    model_config = ConfigDict(extra="allow")

    idIn: Opt[str | list[str]] = MISSING
    languageCode: Opt[str] = MISSING
    pageSize: Opt[str] = MISSING
