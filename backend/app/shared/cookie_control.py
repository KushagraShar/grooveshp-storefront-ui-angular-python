"""The cookie banner's categories and the rule that reads a saved decision.

One list of categories decides whether a saved choice is current, in the browser and here, where a
request's ad consent is read (``app/core/meta_capi.py``). The Angular app holds the same ids in the
same order: change both together.
"""

from collections.abc import Sequence
from dataclasses import dataclass

COOKIE_ID_SEPARATOR = "~"


@dataclass(frozen=True, slots=True)
class CookieControlOptions:
    necessary: tuple[str, ...]
    optional: tuple[str, ...]
    # The marker of a decision: names every category the banner showed.
    consent_cookie: str = "ncc_c"
    # The enabled categories, separated by ``~``.
    enabled_ids_cookie: str = "ncc_e"
    # The services the banner named, separated by ``~``.
    services_cookie: str = "ncc_s"

    @property
    def all_ids(self) -> str:
        """Every category id in one string: the value of a current decision's marker."""
        return "".join((*self.necessary, *self.optional))


COOKIE_CONTROL = CookieControlOptions(
    necessary=("n", "functionality_storage"),
    optional=("ad_storage", "ad_user_data", "ad_personalization", "analytics_storage", "personalization_storage"),
)


def cookie_list(value: str | None) -> list[str] | None:
    """A ``~``-separated consent cookie as its list."""
    return None if value is None else value.split(COOKIE_ID_SEPARATOR)


def is_consent_current(saved_decision: str | None, options: CookieControlOptions = COOKIE_CONTROL) -> bool:
    """Whether the saved decision answers the banner this build shows.

    The value names every category, so a decision saved while the list was different is no
    decision: the visitor is asked again, and until they answer nothing reads their old choices.
    """
    return saved_decision == options.all_ids


def is_decision_effective(
    saved_decision: str | None,
    saved_services: str | None,
    store_services: Sequence[str],
    options: CookieControlOptions = COOKIE_CONTROL,
) -> bool:
    """Whether a saved decision counts for the store as it is now.

    Its marker is current and the services recorded beside it cover every optional service the
    store lists: a store that adds one asks again, a service removed asks nobody, and a decision
    with no record of its services counts only on a store that lists none.
    """
    if not is_consent_current(saved_decision, options):
        return False
    recorded = cookie_list(saved_services) or []
    return all(service in recorded for service in store_services)
