"""The page builder's vocabulary: what its documents may hold and what the storefront reads for them."""

import re
from typing import Final

# How deep a document nests: a section is level 1, a block inside it 2, and so on. Django enforces the same cap on save.
BUILDER_MAX_NODE_DEPTH: Final = 8

# A section or block id in a document (and a key of its `sections` / `blocks` maps). `\w` is ASCII there.
BUILDER_NODE_ID_PATTERN: Final = re.compile(r"[\w-]{1,64}", re.ASCII)
BUILDER_NODE_ID_MAX_LENGTH: Final = 64

# A node's `type`: `<block type>@<version>`.
VERSIONED_BLOCK_TYPE_PATTERN: Final = re.compile(r"([a-z][a-z0-9_]*)@([1-9][0-9]*)")

# The node id the translation overlay uses for a document's own (root) settings.
BUILDER_DOCUMENT_NODE_ID: Final = "@document"

# The record kinds a link names by id, whose address needs the record's current slug (`GET builder/link-targets`).
LINK_SLUG_KINDS: Final = ("product", "category", "blogPost", "blogCategory")

# The most ids of one kind `GET builder/link-targets` answers in one call (Django refuses more).
LINK_TARGETS_MAX_IDS: Final = 100

# What a section's button can do besides following a link, each with the one setting that says what it acts on.
BUILDER_ACTION_TARGETS: Final = {
    "addToCart": "product",
    "addToFavourites": "product",
    "copyCode": "promotion",
    "openWindow": "window",
}

# The store features an action needs, its target's included: with one off it is taken out before anything is read.
BUILDER_ACTION_FEATURES: Final[dict[str, tuple[str, ...]]] = {
    "addToCart": ("cart", "catalogue"),
    "addToFavourites": ("favourites", "catalogue"),
    "copyCode": ("promotions",),
    "openWindow": (),
}

# The elements that open over the page, which a button anywhere on the page can open.
BUILDER_WINDOW_TYPES: Final = ("modal", "slideover")

# The store feature without which Django serves no record or list of a kind. A page of a store with the feature off
# does not ask: a refused read is never cached, so every render would ask again. Media is the page builder's own.
DATA_FEATURES: Final[dict[str, str | None]] = {
    "product": "catalogue",
    "category": "catalogue",
    "blogPost": "blog",
    "blogCategory": "blog",
    "promotion": "promotions",
    "media": None,
}

# Most distinct lists one document reads: each is a call to Django on every page render.
DATA_MAX_QUERIES_PER_DOCUMENT: Final = 12

# Most records one list read of Django returns (its `max_page_size`); a read of more ids is split.
DATA_MAX_PAGE_SIZE: Final = 100

# Most asset ids one `GET builder/media/resolve` answers; a read of more ids is split.
DATA_MEDIA_MAX_IDS: Final = 100

# How long a page's data is served from the server's cache, in seconds. Short on purpose: it holds prices.
DATA_CACHE_SECONDS: Final = 60

# Most records one list of a page returns.
DATA_MAX_QUERY_LIMIT: Final = 24
