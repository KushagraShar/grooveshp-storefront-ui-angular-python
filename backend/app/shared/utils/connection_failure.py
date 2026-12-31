"""What a browser says when the visitor's connection failed, not our code."""

import re
from typing import Final

# A script chunk that would not download, whatever the cause: Chrome, Firefox, Safari, Vite's preload and webpack.
_CHUNK_LOAD_MESSAGE: Final = re.compile(
    r"failed to fetch dynamically imported module|error loading dynamically imported module"
    r"|importing a module script failed|unable to preload css|loading (?:css )?chunk [\w-]+ failed",
    re.IGNORECASE,
)

# What `fetch` rejects with when it got no response at all: the WHOLE message, not one that merely mentions it.
_NO_RESPONSE_MESSAGE: Final = re.compile(
    r"failed to fetch|networkerror when attempting to fetch resource\.?|load failed|a network error occurred\.?",
    re.IGNORECASE,
)


def is_chunk_load_message(message: str) -> bool:
    return _CHUNK_LOAD_MESSAGE.search(message) is not None


def is_no_response_message(message: str) -> bool:
    return _NO_RESPONSE_MESSAGE.fullmatch(message.strip()) is not None
