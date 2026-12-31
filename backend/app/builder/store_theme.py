"""The theme a store's pages are drawn with: the one of its current release, else its design's own."""

import asyncio

from app.builder.data_loaders import data_cache_key
from app.builder.definitions import builder_definitions
from app.builder.settings_schema import parse_settings
from app.builder.targets import read_published_summary
from app.core.cached_route import cached_function
from app.core.context import RequestContext
from app.core.locale import request_locale
from app.core.render_budget import within_render_budget
from app.core.request_tenant import request_tenant_result
from app.core.tenant_host import request_tenant_host
from app.shared.theme.defaults import ThemeSettings, theme_defaults_for
from app.shared.theme.design import resolve_design
from app.shared.utils.degraded_render import mark_degraded_render

_FIVE_MINUTES = 5 * 60


# A release is the only thing that changes the published theme, and it moves the store's tenant-config epoch, which is
# in the key: the new theme reaches the next render with no purge of this name. Without `swr` the entries get a TTL,
# or every release would leave one behind for good.
@cached_function(
    "builderTheme",
    _FIVE_MINUTES,
    lambda tenant_host, locale: data_cache_key(tenant_host, locale, "theme"),
    swr=False,
)
async def read_published_theme(tenant_host: str, locale: str) -> ThemeSettings | None:
    """The theme settings of the store's current release, `None` when it has none.

    A theme that is not one is a broken contract and no merchant's mistake (publishing validates it): an error, which
    like any other failure of the read is never cached.
    """
    theme = (await read_published_summary(tenant_host, locale))["theme"]
    if not theme:
        return None
    parsed = parse_settings(builder_definitions().roots["theme"], theme["settings"])
    if not parsed.success:
        raise ValueError(f"The published theme is not valid: {parsed.error_text()}")
    return parsed.value


async def _load_store_theme(ctx: RequestContext) -> ThemeSettings:
    tenant = (await request_tenant_result(ctx)).config or {}
    schema_name = tenant.get("schemaName")
    locale = request_locale(ctx)
    design = resolve_design(schema_name)
    try:
        published = await within_render_budget(read_published_theme(request_tenant_host(ctx), locale))
    except Exception as error:
        ctx.log.error(action="store-theme:unavailable", error=error, store=schema_name, locale=locale)
        mark_degraded_render(ctx)
        published = None
    return published or theme_defaults_for(design)


async def request_store_theme(ctx: RequestContext) -> ThemeSettings:
    """The theme of this request's page, read once however many ask.

    A store without a published theme has its design's own, which is what the design draws for a store that changed
    nothing. A theme that cannot be read is the same fallback and marks the render degraded: the visitor gets a usable
    page and no cache keeps it, so the wrong colours do not outlive the outage.
    """
    if not hasattr(ctx.state, "store_theme"):
        ctx.state.store_theme = asyncio.ensure_future(_load_store_theme(ctx))
    return await ctx.state.store_theme
