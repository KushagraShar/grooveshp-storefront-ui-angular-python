"""Answers of Django's, made from the generated schemas so that they cannot drift from them.

`sample(django.Cart, uuid=...)` is the smallest payload the schema takes: every key that must be there, null where it
may be null, the first choice of an enumeration.
"""

from types import UnionType
from typing import Annotated, Any, TypeAliasType, Union, get_args, get_origin

from pydantic import BaseModel, TypeAdapter, ValidationError

type Json = dict[str, Any]

TIMESTAMP = "2026-01-01T00:00:00Z"
UUID = "6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f"
OTHER_UUID = "0e2b9c1a-7d3f-4b6e-8a5c-1f2e3d4c5b6a"

# Tried in this order: the first a type takes is its value.
_SCALARS = (
    1,
    "text",
    TIMESTAMP,
    "2026-01-01",
    UUID,
    "maria@example.com",
    "https://shop.test/",
    "10.00",
    "GR",
    False,
    1.5,
    {},
    "",
)


def _value_of(annotation: Any) -> Any:
    if isinstance(annotation, TypeAliasType):
        return _value_of(annotation.__value__)
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        return sample(annotation)
    origin, arguments = get_origin(annotation), get_args(annotation)
    if origin in (Union, UnionType):
        return None if type(None) in arguments else _value_of(arguments[0])
    if origin is list:
        return []
    adapter = TypeAdapter(annotation, config={"strict": True})
    choices = get_args(arguments[0]) if origin is Annotated else arguments
    for candidate in (*choices, *_SCALARS):
        try:
            adapter.validate_python(candidate)
        except ValidationError:
            continue
        return candidate
    raise NotImplementedError(f"No sample value for {annotation!r}")


def sample(model: Any, **overrides: Any) -> Json:
    """The smallest JSON object `model` takes, with `overrides` in place."""
    while isinstance(model, TypeAliasType):
        model = model.__value__
    if model.model_config.get("defer_build"):
        model.model_rebuild()
    needed = {name: field for name, field in model.model_fields.items() if field.is_required()}
    return {
        **{
            field.alias or name: _value_of(
                Annotated[field.annotation, *field.metadata] if field.metadata else field.annotation
            )
            for name, field in needed.items()
            if (field.alias or name) not in overrides
        },
        **overrides,
    }


def page_of(*rows: Json, page: int = 1, total_pages: int = 1) -> Json:
    """A page of a list as Django paginates it."""
    return {
        "links": {"next": None, "previous": None},
        "count": len(rows),
        "totalPages": total_pages,
        "pageSize": 100,
        "pageTotalResults": len(rows),
        "page": page,
        "results": list(rows),
    }
