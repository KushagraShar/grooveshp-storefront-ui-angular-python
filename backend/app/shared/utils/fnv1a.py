"""FNV-1a over a string's UTF-16 units: a short, stable key, never a secret."""

_DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def fnv1a(text: str, seed: int) -> int:
    data = text.encode("utf-16-le", "surrogatepass")
    value = seed & 0xFFFFFFFF
    for index in range(0, len(data), 2):
        value ^= data[index] | (data[index + 1] << 8)
        value = (value * 0x01000193) & 0xFFFFFFFF
    return value


def to_base36(value: int) -> str:
    """JavaScript's `Number.prototype.toString(36)` of a non-negative integer."""
    if value == 0:
        return "0"
    digits: list[str] = []
    while value:
        value, digit = divmod(value, 36)
        digits.append(_DIGITS[digit])
    return "".join(reversed(digits))
