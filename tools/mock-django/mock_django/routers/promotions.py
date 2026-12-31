"""The store's offers."""

from fastapi import APIRouter

from ..context import Caller, Query

router = APIRouter(prefix="/promotion")


@router.get("")
async def promotions(caller: Caller, params: Query):
    """Every offer at once: this list has no pages."""
    offers = [caller.state.promotions.public(row, caller.locale) for row in caller.state.promotions.rows]
    if trigger := params.text("trigger"):
        offers = [offer for offer in offers if offer["trigger"] == trigger]
    return offers


@router.get("/product/{number}")
async def promotions_of_product(number: int, caller: Caller):
    return caller.state.promotions.of_product(caller.state.catalogue.product(number), caller.locale)
