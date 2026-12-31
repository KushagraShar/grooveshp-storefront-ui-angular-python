"""Which windows of a page have something to show."""

from collections import defaultdict, deque
from collections.abc import Callable, Iterable

type Opens = Callable[[str], bool]


def windows_with_content(windows: Iterable[str], shows: Callable[[str, Opens], bool]) -> set[str]:
    """The windows `shows` says it of. It asks `opens` of every window its buttons open.

    A button is something to show only where it leads to something: buttons that lead to each other and to nothing else
    have nothing, however many there are. Each window is looked at once, and again only when one it asked of turns out
    to have something.
    """
    found: set[str] = set()
    fresh: deque[str] = deque()
    waiting: defaultdict[str, dict[str, None]] = defaultdict(dict)

    def look(window: str) -> None:
        def opens(target: str) -> bool:
            if target in found:
                return True
            waiting[target][window] = None
            return False

        if window not in found and shows(window, opens):
            found.add(window)
            fresh.append(window)

    for window in windows:
        look(window)
    while fresh:
        for window in list(waiting[fresh.popleft()]):
            look(window)
    return found
