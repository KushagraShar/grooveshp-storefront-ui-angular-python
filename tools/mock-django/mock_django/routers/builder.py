"""The page builder: what visitors are shown, and what the storefront's editor reads and saves for the staff."""

from fastapi import APIRouter, Request

from ..clock import FAR_FUTURE
from ..context import Body, Caller, Query
from ..domain.builder import (
    STAFF,
    Builder,
    Document,
    public_asset,
    same_revisions,
    scheduled,
    staff_asset,
    staff_session,
)
from ..http import ApiError, Row, find, invalid, not_found, ordered, paginated
from ..media import size_of
from ..text import folded

# What visitors are shown, and what the staff's editor reads and saves.
public = APIRouter(prefix="/builder")
router = APIRouter(prefix="/builder")
# What a version leaves out where it is listed.
VERSION_BODY = ("data", "i18n", "refs")
LINK_KINDS = ("product", "category", "blogPost", "blogCategory", "page", "contentPage", "topic")


# What visitors see


@public.get("/published")
async def published(caller: Caller, params: Query):
    return caller.builder.index(params.text("locale") or caller.locale)


@public.get("/published/{name}")
async def published_page(name: str, caller: Caller, params: Query):
    return caller.builder.published_page(name, params.text("locale") or caller.locale)


@public.get("/link-targets")
async def link_targets(caller: Caller, params: Query):
    """The slug of each record that a page links to by its id."""
    catalogue, blog = caller.state.catalogue, caller.state.blog
    slugs = {
        "product": {number: product.slug for number, product in catalogue.products.items()},
        "category": {number: row["slug"] for number, row in catalogue.categories.items()},
        "blogPost": {number: row["slug"] for number, row in blog.posts.items()},
        "blogCategory": {number: row["slug"] for number, row in blog.categories.items()},
    }
    return {
        kind: {str(number): known[number] for number in params.ids(kind) or [] if number in known}
        for kind, known in slugs.items()
    }


def _resolved(builder: Builder, params: Query, locale: str) -> Row:
    wanted = params.ids("ids") or []
    shown = [public_asset(asset, params.text("locale") or locale) for asset in builder.assets if asset["id"] in wanted]
    return {"results": shown}


@public.get("/media/resolve")
async def resolve_media(caller: Caller, params: Query):
    return _resolved(caller.builder, params, caller.locale)


@router.get("/media/staff-resolve")
async def resolve_media_for_staff(caller: Caller, params: Query):
    return _resolved(caller.staff(), params, caller.locale)


@router.get("/preview-media/{token}")
async def resolve_media_for_link(token: str, caller: Caller, params: Query):
    caller.builder.shared_copies(token)
    return _resolved(caller.builder, params, caller.locale)


# The staff's session


@router.post("/staff-session")
async def open_staff_session(body: Body):
    return staff_session(body["ticket"])


@router.get("/staff-session")
async def read_staff_session(caller: Caller):
    caller.staff()
    return {"expiresAt": FAR_FUTURE, "staff": {**STAFF, "role": caller.staff_role}}


@router.delete("/staff-session", status_code=204)
async def close_staff_session(caller: Caller):
    caller.staff()


@router.get("/features")
async def features(caller: Caller):
    caller.staff()
    switches = caller.state.store.tenant(caller.host)["features"]
    admin = "https://admin.example.com/features/"
    return {"features": {name: {"on": on, "turnOnUrl": None if on else admin} for name, on in switches.items()}}


@router.get("/assistant")
async def assistant(caller: Caller):
    """No assistant: it needs an AI provider, and the editor shows how to set one up instead."""
    caller.staff()
    return {"available": False, "settingsUrl": None, "budget": {"exhausted": False, "resetsAt": FAR_FUTURE}}


@router.post("/presence")
async def presence(body: Body, caller: Caller):
    """Nobody else is ever in the editor."""
    caller.staff()
    return {"documents": {key: [] for key in body["documents"]}}


@router.delete("/presence", status_code=204)
async def leave(caller: Caller):
    caller.staff()


# Documents


@router.get("/documents")
async def documents(request: Request, caller: Caller, params: Query):
    builder, kind = caller.staff(), params.text("kind")
    rows = [builder.summary(row) for row in builder.documents.values() if kind in (None, row.kind)]
    return paginated(request, rows)


@router.get("/documents/{key}")
async def document(key: str, caller: Caller):
    builder = caller.staff()
    return builder.detail(builder.document(key))


@router.put("/documents/{key}/draft")
async def save_draft(key: str, body: Body, request: Request, caller: Caller):
    builder = caller.staff(editing=True)
    return builder.detail(builder.save(key, body, request.headers.get("if-match")))


@router.delete("/documents/{key}", status_code=204)
async def delete_document(key: str, caller: Caller):
    builder = caller.staff(editing=True)
    builder.document(key)
    del builder.documents[key]


def _without_body(version: Row) -> Row:
    return {name: value for name, value in version.items() if name not in VERSION_BODY}


@router.post("/documents/{key}/checkpoint", status_code=201)
async def checkpoint(key: str, body: Body, caller: Caller):
    builder = caller.staff(editing=True)
    return _without_body(builder.keep_version(builder.document(key), "checkpoint", body.get("note", "")))


@router.get("/documents/{key}/versions")
async def versions(key: str, request: Request, caller: Caller):
    document = caller.staff().document(key)
    return paginated(request, [_without_body(version) for version in reversed(document.versions)])


@router.get("/documents/{key}/versions/{number}")
async def version(key: str, number: int, caller: Caller):
    builder = caller.staff()
    return builder.version(builder.document(key), number)


@router.post("/documents/{key}/versions/{number}/restore")
async def restore_version(key: str, number: int, caller: Caller):
    builder = caller.staff(editing=True)
    return builder.detail(builder.restore(builder.document(key), number))


# Publishing


@router.post("/publish/check")
async def check_publish(body: Body, caller: Caller):
    builder = caller.staff()
    shown: list[Document] = [builder.document(key) for key in body["documents"]]
    changed = [row.key for row in shown if builder.summary(row)["hasUnpublishedChanges"]]
    return {"ok": True, "changed": changed, "problems": []}


@router.post("/publish", status_code=201)
async def publish(body: Body, caller: Caller):
    builder = caller.staff(editing=True)
    same_revisions(builder, body["revisions"])
    return builder.publish(body["documents"], body.get("note", ""))


@router.get("/schedules")
async def schedules(request: Request, caller: Caller, params: Query):
    status = params.text("status")
    rows = [row for row in caller.staff().schedules if status in (None, row["status"])]
    return paginated(request, rows)


@router.post("/schedules", status_code=201)
async def schedule(body: Body, caller: Caller):
    """Kept, and never carried out: the mock's clock stands still."""
    builder = caller.staff(editing=True)
    same_revisions(builder, body["revisions"])
    row = scheduled(len(builder.schedules) + 1, body)
    builder.schedules.append(row)
    return row


@router.delete("/schedules/{number}")
async def cancel_schedule(number: int, caller: Caller):
    row = find(caller.staff(editing=True).schedules, lambda row: row["id"] == number)
    row["status"] = "cancelled"
    return row


@router.post("/schedules/{number}/acknowledge")
async def acknowledge_schedule(number: int, caller: Caller):
    row = find(caller.staff(editing=True).schedules, lambda row: row["id"] == number)
    if row["status"] != "failed":
        raise ApiError(409, "Only a release that failed is acknowledged.", "not_failed")
    return row


# Previews


@router.post("/preview/resolve")
async def resolve_preview(body: Body, caller: Caller):
    return caller.staff().preview(body["pageKey"], body.get("locale") or caller.locale, body.get("documents") or {})


@router.get("/preview/{token}/{page}")
async def shared_preview(token: str, page: str, caller: Caller, params: Query):
    builder = caller.builder
    return builder.preview(page, params.text("locale") or caller.locale, builder.shared_copies(token))


@router.get("/preview-links")
async def preview_links(caller: Caller):
    return [shared["link"] for shared in caller.staff().shared.values()]


@router.post("/preview-links", status_code=201)
async def share_preview(body: Body, caller: Caller):
    builder = caller.staff(editing=True)
    same_revisions(builder, body["revisions"])
    return builder.share(body)


@router.delete("/preview-links/{number}", status_code=204)
async def close_preview_link(number: int, caller: Caller):
    shared = caller.staff(editing=True).shared
    token = next((token for token, row in shared.items() if row["link"]["id"] == number), None)
    if token is None:
        raise not_found()
    del shared[token]


# The media library


@router.get("/media")
async def media(request: Request, caller: Caller, params: Query):
    words = folded(params.text("search") or "")
    rows = [row for row in caller.staff().assets if words in folded(f"{row['path']} {' '.join(row['alt'].values())}")]
    return paginated(request, [staff_asset(row) for row in ordered(rows, params.text("ordering"), "-createdAt")])


@router.post("/media", status_code=201)
async def upload_media(body: Body, caller: Caller):
    """Takes the size and the name of a picture; the picture itself is drawn like every other."""
    builder, file = caller.staff(editing=True), body["file"]
    try:
        size = size_of(file.content)
    except OSError:
        raise invalid("file", "Upload a valid image.", "invalid_image") from None
    return staff_asset(builder.add_asset(file.content, file.name.rpartition(".")[0], size, file.mime))


@router.get("/media/{number}")
async def media_asset(number: int, caller: Caller):
    return staff_asset(caller.staff().asset(number))


@router.patch("/media/{number}")
async def change_media(number: int, body: Body, caller: Caller):
    asset = caller.staff(editing=True).asset(number)
    asset.update({name: body[name] for name in ("focalX", "focalY", "alt") if body.get(name) is not None})
    return staff_asset(asset)


@router.delete("/media/{number}", status_code=204)
async def delete_media(number: int, caller: Caller):
    builder = caller.staff(editing=True)
    asset = builder.asset(number)
    if asset["usedBy"]:
        raise ApiError(409, "A page shows this picture.", "media_in_use", usedBy=asset["usedBy"])
    builder.assets.remove(asset)


# What a link can point at


def _records(caller: Caller) -> dict[str, dict[str, Row]]:
    """Every record a link may name, as the editor shows it: `{kind: {id: {label, slug}}}`."""
    state, locale = caller.state, caller.locale
    products = {
        str(row.id): {"label": row.names[locale], "slug": row.slug} for row in state.catalogue.products.values()
    }
    pages = {
        row["slug"]: {"label": row["translations"][locale]["title"], "slug": row["slug"]} for row in state.store.pages
    }
    documents = [row for row in caller.builder.documents.values() if row.kind in ("page", "template")]
    return {
        "product": products,
        "category": _named(state.catalogue.categories, locale),
        "blogPost": {
            key: {**row, "label": row["label"]["title"]} for key, row in _named(state.blog.posts, locale).items()
        },
        "blogCategory": _named(state.blog.categories, locale),
        "page": {row.name: {"label": row.name, "slug": row.name, "source": row.kind} for row in documents},
        "contentPage": pages,
        "topic": {str(row["id"]): _topic(row, locale) for row in state.messages.topics},
    }


def _named(rows: dict[int, Row], locale: str) -> dict[str, Row]:
    return {str(number): {"label": row[locale], "slug": row["slug"]} for number, row in rows.items()}


def _topic(row: Row, locale: str) -> Row:
    return {"label": row["translations"][locale]["name"], "slug": row["slug"]}


@router.get("/link-labels")
async def link_labels(caller: Caller, params: Query):
    caller.staff()
    answer = {}
    for kind, records in _records(caller).items():
        wanted = (params.text(kind) or "").split(",")
        known = {key: {**records[key], "active": True} for key in wanted if key in records}
        answer[kind] = {key: {name: row[name] for name in row if name != "slug"} for key, row in known.items()}
    return {kind: labels for kind, labels in answer.items() if labels}


@router.get("/link-search")
async def link_search(caller: Caller, params: Query):
    caller.staff()
    words = folded(params.text("q") or "")
    kinds = (params.text("kinds") or ",".join(LINK_KINDS)).split(",")
    results = [
        {"kind": kind, "id": int(key) if key.isdigit() else key, "active": True, **row}
        for kind, records in _records(caller).items()
        if kind in kinds
        for key, row in records.items()
        if words in folded(row["label"])
    ]
    return {"results": results[:20]}


# The brand guide


@router.get("/brand-guide")
async def brand_guide(caller: Caller):
    return caller.staff().brand_guide.current()


@router.put("/brand-guide")
async def save_brand_guide(body: Body, request: Request, caller: Caller):
    return caller.staff(editing=True).brand_guide.save(body, request.headers.get("if-match"))


@router.get("/brand-guide/history")
async def brand_guide_history(request: Request, caller: Caller):
    return paginated(request, caller.staff().brand_guide.entries())


@router.get("/brand-guide/history/{number}")
async def past_brand_guide(number: int, caller: Caller):
    guide = caller.staff().brand_guide
    return guide.shown(guide.at(number))


@router.post("/brand-guide/history/{number}/restore")
async def restore_brand_guide(number: int, request: Request, caller: Caller):
    return caller.staff(editing=True).brand_guide.restore(number, request.headers.get("if-match"))
