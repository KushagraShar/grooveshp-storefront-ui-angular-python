"""The links that hand a shopper a cart."""

from fastapi import APIRouter
from starlette.responses import Response

from app.core.cart_link import open_cart_link
from app.core.context import Ctx
from app.core.raw_query import raw_param
from app.shared.i18n.locale_from_path import locale_from_path, localized_path
from app.shared.i18n.locales import SUPPORTED_LOCALES

router = APIRouter()


@router.get("/cart/claim")
async def claim_cart_link(ctx: Ctx) -> Response:
    """The link the shopping assistant ends a conversation with.

    The address has no language prefix, so the language comes with the link when it is not the default.
    """
    return await open_cart_link(ctx, uuid=raw_param(ctx, "uuid"), locale=raw_param(ctx, "locale"))


async def restore_cart_link(ctx: Ctx) -> Response:
    """The link of a guest's checkout reminder, under the language prefix of the store's other pages.

    A guest has no account to sign in to, so the uuid brings the cart back, or adds its products to the cart the
    shopper has by now, and the cart page says which.
    """
    return await open_cart_link(
        ctx, uuid=ctx.path_params["uuid"], locale=locale_from_path(ctx.path), say_recovered=True
    )


for _locale in SUPPORTED_LOCALES:
    router.add_api_route(localized_path(_locale, "/cart/restore/{uuid}"), restore_cart_link, methods=["GET"])
