"""The published document of a page, out of a cache of its own."""

from collections.abc import Sequence
from typing import Any, TypedDict

from app.builder.data_loaders import data_cache_key
from app.builder.document import FeatureOn
from app.builder.nodes import Document
from app.builder.page import FormSource, parse_builder_page
from app.core.backend_fetch import backend_fetch_for
from app.core.cached_route import cached_function
from app.core.exceptions import FetchError
from app.core.parser import parse_data_as
from app.schemas.django import ApiV1BuilderPublishedRetrieveResponse
from app.settings import get_settings


class PublishedDocument(TypedDict):
    document: Document
    # Which it is: a page may be a document of its own or its template.
    source: FormSource
    # What Django knows of the videos its texts embed.
    embeddedVideos: Sequence[dict[str, Any]]


def _is_not_published(error: FetchError) -> bool:
    """Django's own 404 for an unbuilt page, not any other not-found."""
    return error.status == 404 and isinstance(error.data, dict) and error.data.get("code") == "page_not_published"


@cached_function(
    # Django's purge after a release names this function: renamed, a publish reaches visitors only once it runs out.
    "builderPageDocument",
    60 * 5,
    lambda tenant_host, locale, page_key, _feature_on: data_cache_key(tenant_host, locale, f"page:{page_key}"),
)
async def read_published_page(
    tenant_host: str, locale: str, page_key: str, feature_on: FeatureOn
) -> PublishedDocument | None:
    """The document of a page, or `None` for one the store has not built.

    It holds the page's own content and none of what the page shows from the store's data, which is read for each
    request from its own, shorter cache: a price never freezes in here. An unbuilt page is a normal state and so is
    cached; any other failure propagates, since a page that answers 404 must be able to tell it from an outage. The
    features are part of the tenant-config epoch, which keys the entry.
    """
    url = f"{get_settings().api_base_url}/builder/published/{page_key}"
    try:
        answer = await backend_fetch_for(tenant_host, locale)(url, query={"locale": locale})
    except FetchError as error:
        if _is_not_published(error):
            return None
        raise
    published = parse_data_as(answer, ApiV1BuilderPublishedRetrieveResponse)
    page = published["page"]
    return {
        "document": parse_builder_page(feature_on, page),
        "source": {"document": page["key"], "version": page["version"]},
        "embeddedVideos": published["embeddedVideos"],
    }
