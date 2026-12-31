"""JSON pointers into a block's settings (RFC 6901), as Django writes them. `*` stands for every entry of a list."""

from collections.abc import Iterable


def parse_pointer(pointer: str) -> tuple[str, ...]:
    """The decoded segments of a pointer: `''` has none, `'/a/b'` is `('a', 'b')`."""
    if pointer == "":
        return ()
    if not pointer.startswith("/"):
        raise ValueError(f"not a JSON pointer: {pointer!r}")
    # In that order, so `~01` becomes `~1`, never `/`.
    return tuple(segment.replace("~1", "/").replace("~0", "~") for segment in pointer[1:].split("/"))


def format_pointer(segments: Iterable[str | int]) -> str:
    return "".join(f"/{str(segment).replace('~', '~0').replace('/', '~1')}" for segment in segments)
