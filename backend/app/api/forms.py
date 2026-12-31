"""What a visitor sends with a form of a page the merchant built."""

from typing import Any, Final

from fastapi import APIRouter
from starlette.responses import JSONResponse

from app.core.backend_fetch import backend_fetch
from app.core.context import Ctx, RequestContext
from app.core.error import FetchError, forward_upstream_documented_error
from app.core.parser import parse_data_as
from app.core.read_capped_json import read_capped_json
from app.core.user_session import read_user_session
from app.core.validation import validate_request
from app.schemas.body.form_answer import FormAnswerSent, FormAnswersFull
from app.schemas.django import CreateFormAnswerResponse
from app.settings import get_settings

router = APIRouter()

# What Django takes of a request, twice what it keeps of an answer.
_BODY_MAX_BYTES: Final = 128 * 1024
_FORM_OTHER_CUSTOMER: Final = "form_other_customer"


async def _send_answer(ctx: RequestContext, body: dict[str, Any], access_token: str | None) -> Any:
    fetch, url = backend_fetch(ctx), f"{get_settings().api_base_url}/forms/answers"
    if access_token:
        try:
            return await fetch(url, method="POST", body=body, headers={"Authorization": f"Bearer {access_token}"})
        except FetchError as error:
            # Refused before the answer was read: anybody may send one, so it loses the customer and not the answer.
            if error.status != 401:
                raise
    return await fetch(url, method="POST", body=body)


@router.post("/api/forms/answers")
async def send_form_answer(ctx: Ctx) -> Any:
    """Django checks the answer against the form as it was published, and records a signed-in customer with it.

    What one customer typed never goes out under another's name: a tab that missed a sign-out still shows it while the
    cookie is the next one's. That is refused, and what a guest typed goes as a guest's.
    """
    body = validate_request(await read_capped_json(ctx, _BODY_MAX_BYTES), FormAnswerSent)
    typed_by = body.pop("customer")
    session = await read_user_session(ctx)
    signed_in = (session.get("user") or {}).get("id")
    if typed_by is not None and signed_in is not None and signed_in != typed_by:
        return JSONResponse({"code": _FORM_OTHER_CUSTOMER}, status_code=409)
    access_token = (session.get("secure") or {}).get("accessToken") if signed_in == typed_by else None
    try:
        return parse_data_as(await _send_answer(ctx, body, access_token), CreateFormAnswerResponse)
    except FetchError as error:
        # The store keeps as many answers as it may: the visitor is told so, and shown the contact page.
        return await forward_upstream_documented_error(ctx, error, FormAnswersFull)
