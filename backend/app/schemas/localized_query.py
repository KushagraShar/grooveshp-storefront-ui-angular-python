"""The one query parameter a route needs to ask Django for a translation.

Most endpoints answer with every translation and the client picks. A few (the promotions) resolve the text on the
server, in the store's default language when none is named, so their routes name it. It is checked against the
platform's locales because it reaches a cache key: any other string would mint entries without end. Left out, it means
the store's default.
"""

from app.schemas.base import MISSING, Opt, WireModel
from app.shared.i18n.locales import SupportedLocale


class LocalizedQuery(WireModel):
    languageCode: Opt[SupportedLocale] = MISSING
