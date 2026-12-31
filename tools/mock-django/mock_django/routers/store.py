"""What every page needs of the store: who it is, its settings, its texts and its messages."""

from fastapi import APIRouter, Request, Response

from ..clock import Scope, now, uid
from ..context import Body, Caller, Query
from ..http import ApiError, paginated

router = APIRouter()
UNSUBSCRIBE_TOKEN = "demo-unsubscribe"


@router.get("/tenant/resolve")
async def resolve_tenant(request: Request, params: Query):
    return request.app.state.mock.store.tenant(params.text("domain") or "")


@router.get("/tenant/legal-identity")
async def legal_identity(caller: Caller):
    return caller.state.store.legal_identity


@router.get("/settings/public")
async def public_settings(caller: Caller):
    return caller.state.store.settings


@router.get("/texts/overrides")
@router.get("/redirects")
async def nothing_changed():
    """The store has changed no text of the storefront's and redirects no address."""
    return {}


@router.get("/content-page")
async def content_pages(request: Request, caller: Caller):
    def without_body(page):
        titles = {locale: {"title": texts["title"]} for locale, texts in page["translations"].items()}
        hidden = ("embeddedVideos", "contentHashes")
        return {**{name: value for name, value in page.items() if name not in hidden}, "translations": titles}

    return paginated(request, [without_body(page) for page in caller.state.store.pages])


@router.get("/content-page/{slug}")
async def content_page(slug: str, caller: Caller):
    return caller.state.store.page(slug)


@router.post("/contact", status_code=201)
async def contact(body: Body):
    return {**body, "id": 1, "createdAt": now(), "updatedAt": now(), "uuid": uid(Scope.MESSAGE, 1)}


@router.post("/contact/attachment", status_code=201)
async def contact_attachment(body: Body):
    file = body["file"]
    kept = {"uuid": uid(Scope.MESSAGE, 2), "originalName": file.name, "contentType": file.mime}
    return {**kept, "size": len(file.content), "scanStatus": "CLEAN", "createdAt": now()}


@router.post("/feedback", status_code=201)
async def feedback(body: Body):
    return {**body, "id": 1, "createdAt": now(), "updatedAt": now(), "uuid": uid(Scope.MESSAGE, 3)}


@router.post("/forms/answers", status_code=201)
async def form_answers(body: Body):
    return {"answerId": body["answerId"]}


@router.post("/emails/unsubscribe/{token}")
@router.post("/emails/unsubscribe/{token}/all")
async def unsubscribe(token: str):
    if token != UNSUBSCRIBE_TOKEN:
        raise ApiError(400, "This link is not valid.", "invalid_token")
    return Response(status_code=200)


@router.post("/websocket/ticket")
async def websocket_ticket(caller: Caller):
    """A ticket for a socket that the mock does not open: the storefront goes on without live notices."""
    caller.signed_in()
    return {"ticket": "demo-websocket-ticket", "expiresIn": 30}


@router.post("/meta-capi/view-content", status_code=202)
async def view_content():
    return {"detail": "Accepted."}


@router.get("/whats-new/summary")
async def whats_new():
    return {"unread": 0, "url": "https://admin.example.com/whats-new/"}
