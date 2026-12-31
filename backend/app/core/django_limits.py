"""How long this server waits for Django, by what the call is. All in milliseconds, from production figures."""

import re
from typing import Final

# One read, its retry included.
READ_LIMIT_MS: Final = 4_000
# A file a person asked for, which Django draws by itself (a data export, a specimen receipt). No page waits for one.
FILE_READ_LIMIT_MS: Final = 20_000
# A read in which Django may ask the courier (a label, every delivery price of a store with live prices). Django then
# answers with the store's own price: cut off sooner, the shopper gets none.
COURIER_READ_LIMIT_MS: Final = 90_000
# A write, an upload, and the one GET that settles a payment. Never sent twice: Django goes on with an order whose
# answer nobody waits for. Cloudflare answers for us after 125 s, so ours comes just before.
WRITE_LIMIT_MS: Final = 120_000
# A write nobody waits for and nobody misses: a view counted, a click reported.
COUNT_LIMIT_MS: Final = 4_000
# All a page waits for, from the arrival of its request: then it goes on with what it has.
RENDER_BUDGET_MS: Final = 8_000
# What a page whose time is up still gives an answer: enough for one out of the cache.
CACHED_ANSWER_MS: Final = 500

# The checkout's quote: its choices do not fit an address, so this read is a POST.
_READS_BY_POST = re.compile(r"/cart/quote$")


def is_read(method: str, path: str) -> bool:
    """Whether a call only reads. One that does may be given up on; a write never is."""
    return method.upper() in ("GET", "HEAD") or _READS_BY_POST.search(path.partition("?")[0]) is not None
