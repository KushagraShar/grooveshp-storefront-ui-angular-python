"""A page Django resolved as if some drafts were released, made ready for the editor's canvas and a share link."""

import asyncio
from collections.abc import Mapping
from typing import Any

from app.builder.data_loaders import ReadOptions
from app.builder.page import builder_navigation_of, builder_page_of
from app.core.context import RequestContext
from app.shared.utils.builder_editor import parse_builder_document_key


async def builder_preview_of(
    ctx: RequestContext, document_key: str, resolved: Mapping[str, Any], options: ReadOptions
) -> dict[str, Any]:
    """The page and the menus of `resolved` (`{page, groups, embeddedVideos}`) through the published pipeline.

    Links follow the published store: one to a page that is not published is hidden, as it would be until that page is.
    """
    name = parse_builder_document_key(document_key).name
    page, navigation = await asyncio.gather(
        builder_page_of(ctx, name, resolved, options),
        builder_navigation_of(ctx, resolved["groups"], resolved["embeddedVideos"], options),
    )
    return {"pages": {document_key: page}, "navigation": navigation}
