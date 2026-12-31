"""`/robots.txt`, per store.

The tenant middleware lets the path through: an unknown host gets a file that keeps crawlers out, not a 404, which they
read as "everything may be crawled". So the store is looked up here.
"""

from typing import Final

from fastapi import APIRouter
from starlette.responses import PlainTextResponse

from app.core.context import Ctx
from app.core.edge_cache import edge_cache_tags
from app.core.request_tenant import request_tenant_result
from app.seo.robots_txt import CLOSED_ROBOTS_TXT, robots_txt
from app.shared.constants.feeds import NEWS_SITEMAP_PATH
from app.shared.utils.store_preference import store_preference_on

router = APIRouter()

# Cloudflare keeps the file this long; its `Cache-Tag` is how the purge after a store's switch reaches it.
_CACHE_CONTROL: Final = "max-age=14400, must-revalidate"
# How long a crawler is asked to wait after a failed look-up: long enough for an outage of Django to pass.
_RETRY_AFTER_SECONDS: Final = 300


@router.api_route("/robots.txt", methods=["GET", "HEAD"])
async def robots(ctx: Ctx) -> PlainTextResponse:
    """The store's file on its primary domain; "stay out" on any other host, a second copy of the store or none.

    A failed look-up answers 503: a crawler that reads "stay out" with a 200 obeys it for up to a day, while on a 503
    it pauses, asks again, and falls back to its last good copy.
    """
    result = await request_tenant_result(ctx)
    if result.type == "error_5xx":
        return PlainTextResponse("", status_code=503, headers={"retry-after": str(_RETRY_AFTER_SECONDS)})

    headers = {"cache-control": _CACHE_CONTROL}
    primary_domain = result.config.get("primaryDomain") if result.config else None
    if result.config is None or (primary_domain and primary_domain != ctx.tenant_host):
        return PlainTextResponse(CLOSED_ROBOTS_TXT, headers=headers)

    origin = f"https://{primary_domain or ctx.tenant_host}"
    sitemaps = [f"{origin}/sitemap.xml"]
    if store_preference_on(result.config, "newsSitemap"):
        sitemaps.append(f"{origin}{NEWS_SITEMAP_PATH}")
    return PlainTextResponse(
        robots_txt(sitemaps), headers={**headers, "cache-tag": edge_cache_tags(result.config["schemaName"])}
    )
