"""What visitors see of the page builder: the published pages and the store's menus."""

from typing import Any

from fastapi import APIRouter

from app.builder.document_purge import watch_builder_epoch
from app.builder.page import FormSource, builder_navigation_of, page_document_of, render_builder_page, store_feature_of
from app.builder.page_document import read_published_page
from app.builder.targets import read_published_summary
from app.core.cache_key import tenant_cache_key
from app.core.cached_route import cached_route
from app.core.context import Ctx
from app.core.locale import request_locale
from app.core.tenant_host import request_tenant_host
from app.core.validation import router_params
from app.schemas.builder import BuilderPageParams

router = APIRouter(prefix="/api/builder")


@router.get("/navigation")
@cached_route(
    # Django's purge after a release names this handler.
    name="builderChrome",
    max_age=60 * 5,
    stale_max_age=60 * 60,
    key=lambda ctx: tenant_cache_key(ctx, "builder:chrome"),
)
async def get_navigation(ctx: Ctx) -> Any:
    """The header, mobile and footer documents of the current release as the links and columns the chrome reads.

    A group the release does not have is absent, and the chrome draws its built-in menu. If a read fails the route
    fails, instead of answering a menu that hides the wrong links. An answer that lacks what one of its sections shows,
    or that read records before a purge dropped them, is not stored.
    """
    has_purged = await watch_builder_epoch(ctx)
    published = await read_published_summary(request_tenant_host(ctx), request_locale(ctx))
    groups = published["groups"]
    sources = {name: FormSource(document=group["key"], version=group["version"]) for name, group in groups.items()}
    navigation = await builder_navigation_of(ctx, groups, published["embeddedVideos"], sources=sources)
    if navigation.get("readFailed") or await has_purged():
        ctx.response_headers["Cache-Control"] = "no-store"
    return navigation


@router.get("/pages/{pageKey}")
async def get_page(ctx: Ctx) -> Any:
    """A published page ready to render, or `{page: null}`, the normal state of a page the store has not built.

    The document and the data its sections show are cached apart, on purpose: a release never changes and lives
    minutes, while a price changes any time and must not freeze inside it. The answer itself is not cached.
    """
    page_key = (await router_params(ctx, BuilderPageParams))["pageKey"]
    published = await read_published_page(
        request_tenant_host(ctx), request_locale(ctx), page_key, store_feature_of(ctx)
    )
    if published is None:
        return {"page": None}
    document = page_document_of(ctx, page_key, published["document"])
    page = await render_builder_page(ctx, document, published["embeddedVideos"], source=published["source"])
    return {"page": page}
