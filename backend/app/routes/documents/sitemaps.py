"""`/sitemap.xml` and `/news-sitemap.xml`. The gateway keeps both (`app/gateway/route_rules.py`)."""

from typing import Final

from fastapi import APIRouter
from starlette.responses import Response

from app.core.context import Ctx
from app.core.exceptions import HttpError
from app.core.log import log
from app.seo.news_sitemap import news_sitemap_xml
from app.seo.sitemap import build_sitemap, incomplete_sitemap
from app.shared.constants.feeds import NEWS_SITEMAP_PATH
from app.shared.utils.store_preference import store_preference_on

router = APIRouter()

_SITEMAP_TYPE: Final = "text/xml; charset=UTF-8"


@router.api_route("/sitemap.xml", methods=["GET", "HEAD"])
async def sitemap(ctx: Ctx) -> Response:
    document = await build_sitemap(ctx)
    if not document.is_complete:
        return incomplete_sitemap(document.xml, _SITEMAP_TYPE)
    # No purge reaches a copy at the edge or in a browser.
    return Response(document.xml, media_type=_SITEMAP_TYPE, headers={"cache-control": "no-cache, no-store"})


@router.api_route(NEWS_SITEMAP_PATH, methods=["GET", "HEAD"])
async def news_sitemap(ctx: Ctx) -> Response:
    """The store's Google News sitemap while its `newsSitemap` preference is on, else a 404 with no work done."""
    tenant = ctx.tenant
    if not tenant or not store_preference_on(tenant, "newsSitemap"):
        raise HttpError(404, status_text="Not Found")
    try:
        xml = await news_sitemap_xml(ctx, tenant)
    except Exception as error:
        log.error(action="news-sitemap:build", error=error)
        return incomplete_sitemap("Service Unavailable", "text/plain; charset=UTF-8")
    return Response(xml, media_type="application/xml; charset=UTF-8")
