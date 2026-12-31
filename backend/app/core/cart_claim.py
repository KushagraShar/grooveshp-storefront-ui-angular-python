"""Following a link that names a guest's cart."""

from typing import Any

from app.core.backend_fetch import backend_fetch
from app.core.cart_session import get_cart_headers, handle_cart_response
from app.core.context import RequestContext
from app.core.parser import parse_data_as
from app.schemas.django import ClaimCartResponse
from app.settings import get_settings


async def claim_cart(ctx: RequestContext, uuid: str) -> dict[str, Any]:
    """Claim the guest's cart ``uuid`` for this browser's cart session.

    Django does it (``POST /cart/claim``), for the session the headers name, and answers with the
    cart the shopper goes on with:

    - their own while it holds products, and always an account's: the link's products are added to
      it and the link's cart is gone;
    - the link's, for a guest whose cart holds none;
    - their own again, with nothing added, when the link's cart is gone and theirs holds products.
      Otherwise 404 ``cart_not_found``, which raises.

    ``merged`` says this claim really added something to a cart that already held products. The
    session keeps exactly the cart answered, and changes only once one is.

    Used by ``/cart/claim`` (the assistant's checkout link), ``/cart/restore/<uuid>`` (a guest's
    checkout reminder) and ``/api/cart/claim`` (the chat widget, when the browser had no cart).
    """
    answer = await backend_fetch(ctx)(
        f"{get_settings().api_base_url}/cart/claim",
        method="POST",
        headers=await get_cart_headers(ctx),
        body={"uuid": uuid},
    )
    claim = parse_data_as(answer, ClaimCartResponse)
    await handle_cart_response(ctx, claim["cart"])
    ctx.log.set(cart={"claimed": claim["cart"]["uuid"], "merged": claim["merged"]})
    return claim
