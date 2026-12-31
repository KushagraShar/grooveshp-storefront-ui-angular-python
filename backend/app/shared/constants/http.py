"""Status codes and headers with a meaning of their own between this server and the storefront app."""

from typing import Final

# The answer to a request whose session was replaced while it was out (425 Too Early): Django refused the token of
# before, and the browser has, or is about to get, the one of now. Never a 401, which says that the sign-in has ended.
SESSION_REPLACED: Final = 425

# The answer of a route that could not read Django's: Django has answered, so a change may well be made.
UNREADABLE_ANSWER: Final = 422

# The response header that carries the request's id to the browser, and to Django as `X-Correlation-ID`.
REQUEST_ID_HEADER: Final = "x-request-id"

# An answer the edge never keeps, and a browser asks again for before it reuses its copy.
ORIGIN_ONLY_CACHE_HEADERS: Final[dict[str, str]] = {
    "cache-control": "no-cache",
    "cloudflare-cdn-cache-control": "no-store",
}
