"""The block catalogue Django validates every save of a builder document against."""

from fastapi import APIRouter
from starlette.responses import Response

from app.builder.catalogue import block_catalogue_document
from app.core.context import Ctx
from app.core.validation import validated_query
from app.schemas.builder import BuilderCatalogueQuery
from app.shared.utils.versioned_json import answer_versioned_json

router = APIRouter(prefix="/api/builder/catalogue")


@router.get("")
async def get_catalogue(ctx: Ctx) -> Response:
    """Every section and block with its settings as JSON Schema, its limits and its allowed children.

    Public and the same for every caller: a constant of the build, so what a store can save always matches the
    deployed storefront. `?schema=` names the store whose design it is for.
    """
    query = await validated_query(ctx, BuilderCatalogueQuery)
    document = block_catalogue_document(query.get("schema"))
    return answer_versioned_json(ctx, document.hash, document.json)
