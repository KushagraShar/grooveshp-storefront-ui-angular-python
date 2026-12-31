"""What an agent reads of the platform storefront: `/llms.txt`, and any page as Markdown at its address with `.md`.

The tenant middleware lets both through, so the store is looked up here. On every other store `ai_ready_gate` answers
404 before them, but for a twin the gateway asks for itself: a client may negotiate Markdown on any store.
"""

from collections.abc import Mapping
from typing import Any, Final

from fastapi import APIRouter
from starlette.responses import Response

from app.builder.ai_surfaces import serves_ai_surfaces
from app.core.context import Ctx, RequestContext
from app.core.exceptions import HttpError
from app.core.page_render import render_page
from app.core.request_tenant import request_tenant_result
from app.seo.llms_txt import llms_txt_files
from app.seo.markdown_paths import has_markdown_twin, page_path_of
from app.seo.markdown_twin import markdown_twin, missing_page_markdown, twin_location
from app.seo.site import site_of, store_origin
from app.seo.sitemap import build_sitemap, incomplete_sitemap

router = APIRouter()

_INDEX_TYPE: Final = "text/plain; charset=utf-8"
_INDEX_CACHE_CONTROL: Final = "public, max-age=600, stale-while-revalidate=3600"


async def _resolve_store(ctx: RequestContext) -> Mapping[str, Any]:
    ctx.tenant = (await request_tenant_result(ctx)).config
    if ctx.tenant is None:
        raise HttpError(404, status_text="Not Found")
    return ctx.tenant


@router.api_route("/llms.txt", methods=["GET", "HEAD"])
@router.api_route("/llms/{_name}.txt", methods=["GET", "HEAD"])
async def llms_txt(ctx: Ctx) -> Response:
    """The index of the store's pages: the addresses of its sitemap, in more than one file where they are many."""
    tenant = await _resolve_store(ctx)
    if not serves_ai_surfaces(tenant):
        raise HttpError(404, status_text="Not Found")
    sitemap = await build_sitemap(ctx)
    index = llms_txt_files(site_of(ctx, tenant), [entry.loc for entry in sitemap.entries]).get(ctx.path)
    if index is None:
        raise HttpError(404, status_text="Not Found")
    if not sitemap.is_complete:
        return incomplete_sitemap(index, _INDEX_TYPE)
    return Response(index, media_type=_INDEX_TYPE, headers={"cache-control": _INDEX_CACHE_CONTROL})


@router.api_route("/{_page:path}.md", methods=["GET", "HEAD"])
async def page_as_markdown(ctx: Ctx) -> Response:
    """The page as an anonymous visitor gets it, or, where it leads elsewhere, the way to that page's twin."""
    await _resolve_store(ctx)
    path = page_path_of(ctx.path)
    if not has_markdown_twin(path):
        raise HttpError(404, status_text="Not Found")
    page = await render_page(ctx, f"{path}?{ctx.raw_query}" if ctx.raw_query else path)
    origin = store_origin(ctx)
    if location := page.headers.get("location"):
        return ctx.redirect(twin_location(location, origin), page.status_code)
    if page.status_code == 404:
        return _markdown(missing_page_markdown(origin, path), page, f"{origin}{path}", origin)
    if page.status_code >= 400:
        raise HttpError(page.status_code)
    twin = markdown_twin(bytes(page.body).decode(), origin, path)
    if twin is None:
        # The Angular server is down, and the page is an app that a browser would have to run.
        raise HttpError(503, status_text="Service Unavailable")
    return _markdown(twin, page, f"{origin}{path}", origin)


def _markdown(text: str, page: Response, address: str, origin: str) -> Response:
    headers = {
        # Beside the page at an address of its own, and never a copy of it in a cache.
        "cache-control": "private, no-store",
        "cdn-cache-control": "no-store",
        "vary": "Accept",
        "link": (
            f'<{address}>; rel="alternate"; type="text/html", <{address}>; rel="canonical", '
            f'<{origin}/llms.txt>; rel="describedby"'
        ),
    }
    if robots := page.headers.get("x-robots-tag"):
        headers["x-robots-tag"] = robots
    return Response(text, status_code=page.status_code, media_type="text/markdown; charset=utf-8", headers=headers)
