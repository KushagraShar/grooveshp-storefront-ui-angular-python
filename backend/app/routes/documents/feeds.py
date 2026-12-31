"""The store's RSS feeds: `/rss.xml` and `/blog/rss.xml`, each under `/<locale>` in every language but the default."""

from fastapi import APIRouter
from starlette.responses import Response

from app.core.context import Ctx
from app.core.edge_cache import edge_cache_headers
from app.core.exceptions import HttpError
from app.core.locale import request_locale
from app.core.log import log
from app.core.store_feature import event_store_feature
from app.seo.rss_feed import store_rss_feed
from app.shared.constants.feeds import RSS_FEED_PATHS
from app.shared.constants.prerender import with_locale_prefixes
from app.shared.i18n.locale_from_path import split_locale

router = APIRouter()


async def rss_feed(ctx: Ctx) -> Response:
    """The feed at the request's address, in the language of its path.

    404 for a language the store does not serve and while its blog is off, since both feeds are blog feeds first. Every
    other failure is one generic 500: the reader learns nothing of its cause, the log all of it.
    """
    locale, route = split_locale(ctx.path)
    if ctx.tenant is None or locale != request_locale(ctx) or not event_store_feature(ctx, "blog"):
        raise HttpError(404, status_text="Not Found")
    kind = next(kind for kind, path in RSS_FEED_PATHS.items() if path == route)
    try:
        feed = await store_rss_feed(ctx, ctx.tenant, kind)
    except Exception as error:
        log.error(action="rss:generate", feed=kind, error=error)
        raise HttpError(500, status_text="Failed to generate RSS feed") from error
    # The edge keeps it, and the purge Django queues after a change clears that copy too.
    headers = edge_cache_headers(ctx.tenant["schemaName"])
    return Response(feed, media_type="application/rss+xml; charset=UTF-8", headers=headers)


for _path in RSS_FEED_PATHS.values():
    for _address in with_locale_prefixes(_path):
        router.add_api_route(_address, rss_feed, methods=["GET", "HEAD"])
