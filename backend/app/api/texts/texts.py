"""The storefront's texts: what a store may replace, what it replaced, and whether a replacement holds."""

from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.parser import parse_data_as
from app.core.validation import validated_body, validated_query
from app.schemas.body.text_validate import TextValidateBody
from app.schemas.django import ApiV1TextsOverridesRetrieveQuery, ApiV1TextsOverridesRetrieveResponse
from app.schemas.text_schema import TextCatalogueQuery
from app.settings import get_settings
from app.shared.utils.versioned_json import answer_versioned_json
from app.texts.catalogue import text_catalogue_document
from app.texts.validation import validate_text

router = APIRouter(prefix="/api/texts")

_HOUR = 60 * 60


@router.get("/catalogue")
async def get_catalogue(ctx: Ctx) -> Response:
    """Every editable text of this build with its defaults; `?schema=` lists what that store's storefront renders.

    Public: the defaults ship to every browser anyway. Never a store's own texts, so nothing here is keyed by store.
    """
    query = await validated_query(ctx, TextCatalogueQuery)
    document = text_catalogue_document(query.get("schema"))
    return answer_versioned_json(ctx, document.hash, document.json)


@router.get("/overrides")
@cached_route(
    # Django's purge after an edit names this handler; the time only bounds a missed one.
    name="textOverrides",
    max_age=_HOUR,
    stale_max_age=24 * _HOUR,
    key=lambda ctx: tenant_cache_key(ctx, f"text-overrides:{ctx.query.get('language', 'undefined')}"),
)
async def get_overrides(ctx: Ctx) -> Any:
    """A store's replacement texts for one language, `{namespace: {key: text}}`; an empty object is data too."""
    query = await validated_query(ctx, ApiV1TextsOverridesRetrieveQuery)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/texts/overrides", query=query)
    return parse_data_as(response, ApiV1TextsOverridesRetrieveResponse)


@router.post("/validate")
async def validate(ctx: Ctx) -> Any:
    """Whether a store-written text may replace a default: 200 `{ok: true}`, or a 422 that says why not.

    Django asks before it stores one, so the message syntax lives in one place. Public and without side effects.
    """
    refused = validate_text(TextValidateBody(**await validated_body(ctx, TextValidateBody)))
    if refused is None:
        return {"ok": True}
    ctx.status_code = 422
    return refused
