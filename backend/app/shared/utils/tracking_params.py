"""A URL without some of its query params, the others byte for byte."""

from collections.abc import Callable
from urllib.parse import unquote_plus

from app.shared.constants.tracking_params import TRACKING_PARAMS, UTM_PARAM_PREFIX


def is_tracking_param(name: str) -> bool:
    lower = name.lower()
    return lower in TRACKING_PARAMS or lower.startswith(UTM_PARAM_PREFIX)


def without_query_params(path_and_query: str, drop: Callable[[str], bool]) -> str:
    """`path_and_query` without the params `drop` names. Nothing is decoded and written again, so a URL that holds none
    of them comes back as the very same string."""
    path, separator, query = path_and_query.partition("?")
    if not separator:
        return path_and_query
    pairs = query.split("&")
    kept = [pair for pair in pairs if not drop(unquote_plus(pair.partition("=")[0]))]
    if len(kept) == len(pairs):
        return path_and_query
    return f"{path}?{'&'.join(kept)}" if kept else path


def without_tracking_params(path_and_query: str) -> str:
    return without_query_params(path_and_query, is_tracking_param)
