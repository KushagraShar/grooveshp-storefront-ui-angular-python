"""What a request is read as."""

import pytest

from app.core.context import parse_cookies, parse_query


@pytest.mark.parametrize(
    ("header", "cookies"),
    [
        ("a=1; b=%CE%B1", {"a": "1", "b": "\u03b1"}),
        # Another script's cookie: broken encoding, whether of the characters or of the escapes, stays as it was sent.
        ("_fbp=%E0%A4%A", {"_fbp": "%E0%A4%A"}),
        ("tracker=%C3%28; share=100%; a=b%20c", {"tracker": "%C3%28", "share": "100%", "a": "b c"}),
        ('quoted="x y"', {"quoted": "x y"}),
        # Browsers send the more specific cookie of a name first.
        ("a=1; a=2", {"a": "1"}),
        ("novalue; =x; ok=", {"ok": ""}),
        ("", {}),
    ],
)
def test_reads_cookies(header: str, cookies: dict[str, str]) -> None:
    assert parse_cookies(header) == cookies


def test_reads_a_query_as_h3_does() -> None:
    assert parse_query("a=1&b=x+y&b=z&c&__proto__=1&=2") == {"a": "1", "b": ["x y", "z"], "c": ""}
