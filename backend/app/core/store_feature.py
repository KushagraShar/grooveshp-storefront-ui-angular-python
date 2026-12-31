"""The gate of a route whose Django endpoint belongs to a store feature."""

from app.core.context import RequestContext
from app.core.exceptions import HttpError
from app.shared.utils.store_feature import store_feature_on


def event_store_feature(ctx: RequestContext, name: str) -> bool:
    """Whether a store feature is on for the request's store."""
    return store_feature_on(ctx.tenant, name)


def require_store_feature(ctx: RequestContext, *names: str) -> None:
    """404 for a store without every one of `names`, before Django is asked.

    Django refuses too, but every call proves it is this server's: a stranger walking the routes would be logged as the
    storefront asking for a feature it does not have, and page the team.
    """
    if not all(event_store_feature(ctx, name) for name in names):
        raise HttpError(404, status_text="Not Found")
