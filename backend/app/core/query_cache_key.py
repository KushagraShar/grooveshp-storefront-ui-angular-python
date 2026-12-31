"""The part of a cached list route's key that comes from its query."""

from typing import Any
from urllib.parse import quote

from pydantic import BaseModel

from app.core.context import RequestContext


def query_cache_key(ctx: RequestContext, model: type[BaseModel]) -> str:
    """Every parameter the route validates with `model` (and so forwards to Django), in the model's own order.

    The key so does not depend on the order a caller wrote them in, and a filter Django adds is keyed the day the
    models are generated again: `tenant_cache_key(ctx, f"name:{query_cache_key(ctx, model)}")`.
    """
    names = [field.alias or name for name, field in model.model_fields.items()]
    return "&".join(f"{name}={_text(ctx.query[name])}" for name in names if name in ctx.query)


def _text(value: Any) -> str:
    return ",".join(quote(item, safe="-_.!~*'()") for item in (value if isinstance(value, list) else [value]))
