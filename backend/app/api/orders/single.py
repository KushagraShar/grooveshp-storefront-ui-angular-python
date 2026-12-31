"""One order: read, changed, paid, cancelled, ordered again, and its documents.

The module is named to come after `listing.py`: `app/main.py` includes them by name, and `/api/orders/{id}` would take
`/api/orders/my-orders`.
"""

from typing import Any

from fastapi import APIRouter
from starlette.responses import Response

from app.core.auth import create_headers, get_all_auth_access_token, require_all_auth_access_token
from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.django_limits import COURIER_READ_LIMIT_MS, FILE_READ_LIMIT_MS
from app.core.error import FetchError, HttpError, forward_upstream_documented_error
from app.core.parser import parse_data_as
from app.core.payment_language import remember_payment_language
from app.core.validation import router_params, validated_body, validated_query
from app.schemas.django import (
    CancelOrderBody,
    CancelOrderPath,
    CancelOrderResponse,
    CreateOrderCheckoutSessionBody,
    CreateOrderCheckoutSessionPath,
    CreateOrderCheckoutSessionResponse,
    DownloadOrderSpecimenReceiptPath,
    DownloadOrderSpecimenReceiptQuery,
    ListOrderWithdrawalsPath,
    ListOrderWithdrawalsResponse,
    PartialUpdateOrderBody,
    PartialUpdateOrderPath,
    PartialUpdateOrderResponse,
    ReorderOrderPath,
    ReorderOrderResponse,
    RetrieveOrderInvoicePath,
    RetrieveOrderInvoiceResponse,
    RetrieveOrderPath,
    RetrieveOrderResponse,
    RetrieveOrderWithdrawalEligibilityPath,
    RetrieveOrderWithdrawalEligibilityResponse,
    UpdateOrderBody,
    UpdateOrderPath,
    UpdateOrderResponse,
)
from app.schemas.orders import CancelRefusal, GuestOrderQuery, ShipmentLabelPath
from app.settings import get_settings

router = APIRouter(prefix="/api/orders/{id}")


def _order_url(order_id: str, path: str = "") -> str:
    return f"{get_settings().api_base_url}/order/{order_id}{path}"


async def _read_as_owner(ctx: RequestContext, path_model: Any, path: str, response_model: Any) -> Any:
    """What only the signed-in owner may read of the order."""
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, path_model)
    response = await backend_fetch(ctx)(
        _order_url(params["id"], path),
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, response_model)


async def _change_as_owner(
    ctx: RequestContext, method: str, path_model: Any, body_model: Any, response_model: Any
) -> Any:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, path_model)
    body = await validated_body(ctx, body_model)
    response = await backend_fetch(ctx)(
        _order_url(params["id"]),
        method=method,
        body=body,
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, response_model)


async def _read_pdf(
    ctx: RequestContext, url: str, *, access_token: str | None, limit_ms: int, filename: str, uuid: str | None = None
) -> Response:
    """A PDF of Django's, passed on as a download."""
    response = await backend_fetch(ctx).raw(
        url,
        query={"uuid": uuid},
        headers=create_headers(ctx, None, access_token),
        timeout=limit_ms,
    )
    if not response.content:
        raise HttpError(502, status_text="Empty PDF body from upstream")
    return Response(
        response.content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("")
async def get_order(ctx: Ctx) -> Any:
    return await _read_as_owner(ctx, RetrieveOrderPath, "", RetrieveOrderResponse)


@router.put("")
async def update_order(ctx: Ctx) -> Any:
    return await _change_as_owner(ctx, "PUT", UpdateOrderPath, UpdateOrderBody, UpdateOrderResponse)


@router.patch("")
async def patch_order(ctx: Ctx) -> Any:
    return await _change_as_owner(
        ctx, "PATCH", PartialUpdateOrderPath, PartialUpdateOrderBody, PartialUpdateOrderResponse
    )


@router.post("/cancel")
async def cancel_order(ctx: Ctx) -> Any:
    """Cancel the order, as its owner or as the guest who holds its uuid.

    A refusal carries an `error.type` that the page words itself: 400 `parcel_with_courier` (the courier has the parcel
    already) and 503 `courier_unreachable` (no answer; try again later). So Django's body goes on as it came: any 4xx,
    and a 5xx only when it is such a typed refusal.
    """
    access_token = await get_all_auth_access_token(ctx)
    params = await router_params(ctx, CancelOrderPath)
    query = await validated_query(ctx, GuestOrderQuery)
    body = await validated_body(ctx, CancelOrderBody)
    try:
        response = await backend_fetch(ctx)(
            _order_url(params["id"], "/cancel"),
            method="POST",
            query=query,
            body=body,
            headers=create_headers(ctx, None, access_token),
        )
    except FetchError as error:
        return await forward_upstream_documented_error(ctx, error, CancelRefusal)
    return parse_data_as(response, CancelOrderResponse)


@router.post("/create-checkout-session")
async def create_checkout_session(ctx: Ctx) -> Any:
    """Start paying for the order with the provider asked for."""
    access_token = await get_all_auth_access_token(ctx)
    params = await router_params(ctx, CreateOrderCheckoutSessionPath)
    query = await validated_query(ctx, GuestOrderQuery)
    body = await validated_body(ctx, CreateOrderCheckoutSessionBody)
    response = await backend_fetch(ctx)(
        _order_url(params["id"], "/create_checkout_session"),
        method="POST",
        query=query,
        body=body,
        headers=create_headers(ctx, None, access_token),
    )
    session = parse_data_as(response, CreateOrderCheckoutSessionResponse)
    remember_payment_language(ctx, session["provider"])
    return session


@router.get("/invoice")
async def get_invoice(ctx: Ctx) -> Any:
    access_token = await get_all_auth_access_token(ctx)
    params = await router_params(ctx, RetrieveOrderInvoicePath)
    query = await validated_query(ctx, GuestOrderQuery)
    response = await backend_fetch(ctx)(
        _order_url(params["id"], "/invoice"),
        query=query,
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, RetrieveOrderInvoiceResponse)


@router.post("/reorder")
async def reorder(ctx: Ctx) -> Any:
    """Put a past order's items back into the signed-in shopper's cart.

    Django checks the owner (a guest's order cannot be ordered again) and names the items it left out: a product that
    is inactive now, or short of the quantity.
    """
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, ReorderOrderPath)
    response = await backend_fetch(ctx)(
        _order_url(params["id"], "/reorder"),
        method="POST",
        headers=create_headers(ctx, None, access_token),
    )
    return parse_data_as(response, ReorderOrderResponse)


@router.get("/shipment-label")
async def download_shipment_label(ctx: Ctx) -> Response:
    access_token = await require_all_auth_access_token(ctx)
    params = await router_params(ctx, ShipmentLabelPath)
    return await _read_pdf(
        ctx,
        _order_url(params["id"], "/shipment_label"),
        access_token=access_token,
        limit_ms=COURIER_READ_LIMIT_MS,
        filename=f"shipping-label-{params['id']}.pdf",
    )


@router.get("/specimen")
async def download_specimen(ctx: Ctx) -> Response:
    """The watermarked specimen receipt of a demo store's order, which Django draws on the request.

    A signed-in shopper is known by the session and a guest by the confirmation link's `uuid`, as for the invoice.
    """
    access_token = await get_all_auth_access_token(ctx)
    params = await router_params(ctx, DownloadOrderSpecimenReceiptPath)
    query = await validated_query(ctx, DownloadOrderSpecimenReceiptQuery)
    return await _read_pdf(
        ctx,
        _order_url(params["id"], "/specimen/download"),
        access_token=access_token,
        limit_ms=FILE_READ_LIMIT_MS,
        filename=f"specimen-{params['id']}.pdf",
        uuid=query.get("uuid"),
    )


@router.get("/withdrawal-eligibility")
async def get_withdrawal_eligibility(ctx: Ctx) -> Any:
    """What the signed-in owner can still withdraw from this order; 404 when nothing is open."""
    return await _read_as_owner(
        ctx,
        RetrieveOrderWithdrawalEligibilityPath,
        "/withdrawal-eligibility",
        RetrieveOrderWithdrawalEligibilityResponse,
    )


@router.get("/withdrawals")
async def list_withdrawals(ctx: Ctx) -> Any:
    """The withdrawal statements the signed-in owner sent for this order."""
    return await _read_as_owner(ctx, ListOrderWithdrawalsPath, "/withdrawals", ListOrderWithdrawalsResponse)
