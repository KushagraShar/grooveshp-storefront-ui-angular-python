"""HTTP status classification."""


def is_client_error(status: int | None) -> bool:
    """A 4xx is client behaviour, worth a warning; a 5xx is a fault of ours and stays an error."""
    return status is not None and 400 <= status < 500
