"""Numbers as text."""


def number_text(value: float) -> str:
    """A number as JavaScript and JSON readers expect it: `30`, not `30.0`."""
    return str(int(value)) if float(value).is_integer() else repr(value)
