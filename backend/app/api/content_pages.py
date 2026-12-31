"""The store's own texts: its legal pages and the ones under `/info`."""

from typing import Any, get_args

from fastapi import APIRouter

from app.core.backend_fetch import backend_fetch
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx, RequestContext
from app.core.exceptions import FetchError
from app.core.parser import parse_data_as
from app.core.query_cache_key import query_cache_key
from app.core.validation import router_params, validated_query
from app.schemas.django import (
    CheckoutLegalDocumentEnum,
    ListContentPageQuery,
    ListContentPageResponse,
    RetrieveContentPagePath,
    RetrieveContentPageResponse,
)
from app.settings import get_settings

router = APIRouter()

_CHECKOUT_LEGAL_TEXTS = frozenset(get_args(CheckoutLegalDocumentEnum))


@router.get("/api/content-pages")
@cached_route(
    name="ContentPageViewSet",
    max_age=60 * 10,
    stale_max_age=60 * 60 * 24,
    key=lambda ctx: tenant_cache_key(ctx, f"content-pages:{query_cache_key(ctx, ListContentPageQuery)}"),
)
async def list_content_pages(ctx: Ctx) -> Any:
    query = await validated_query(ctx, ListContentPageQuery)
    response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/content-page", query=query)
    return parse_data_as(response, ListContentPageResponse)


def _is_fresh_legal_text(ctx: RequestContext) -> bool:
    """`?fresh=1`: the checkout asks for a legal text whose version may have moved since it was read.

    Any other slug ignores the flag, or a visitor could make every page a round trip to Django.
    """
    return ctx.query.get("fresh") == "1" and ctx.path_params["slug"] in _CHECKOUT_LEGAL_TEXTS


@router.get("/api/content-pages/{slug}")
@cached_route(
    name="ContentPageDetailViewSet",
    max_age=60 * 10,
    stale_max_age=60 * 60 * 2,
    key=lambda ctx: tenant_cache_key(ctx, f"content-page:{ctx.path_params['slug']}"),
    should_bypass_cache=_is_fresh_legal_text,
)
async def get_content_page(ctx: Ctx) -> Any:
    """`{page}`, with `None` where nothing is published at the slug.

    That is the normal state of every legal page a merchant has not written, which each render asks for: as data it is
    cached, and the log carries no warning for it. Any other failure is raised, so a reader can tell the two apart.
    """
    params = await router_params(ctx, RetrieveContentPagePath)
    try:
        response = await backend_fetch(ctx)(f"{get_settings().api_base_url}/content-page/{params['slug']}")
    except FetchError as error:
        if error.status == 404:
            return {"page": None}
        raise
    return {"page": parse_data_as(response, RetrieveContentPageResponse)}
