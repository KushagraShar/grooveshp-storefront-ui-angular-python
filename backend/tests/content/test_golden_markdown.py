"""A page as Markdown, held to the original's converter (`golden/markdown.json`)."""

import re
from typing import Any

import pytest

from app.seo.html_to_markdown import element_markdown
from app.seo.html_tree import Element, parse_html
from tests.content.golden import GOLDEN_DIR, golden

GOLDEN = golden("markdown")


def settled(markdown: str) -> str:
    """Without what no reader sees: more than one blank line in a row, which ours never writes."""
    return re.sub(r"\n{3,}", "\n\n", markdown).strip()


def convert(content: Element | None) -> str:
    assert content is not None
    return settled(element_markdown(content, GOLDEN["origin"]))


@pytest.mark.parametrize("sample", GOLDEN["samples"].values(), ids=GOLDEN["samples"])
def test_samples(sample: dict[str, Any]) -> None:
    assert convert(parse_html(f"<main>{sample['html']}</main>").first("main")) == settled(sample["markdown"])


@pytest.mark.parametrize("name", GOLDEN["pages"])
def test_whole_pages(name: str) -> None:
    page = parse_html((GOLDEN_DIR / "pages" / name).read_text("utf-8"))
    assert convert(page.first("main")) == settled(GOLDEN["pages"][name])


@pytest.mark.parametrize(
    ("html", "markdown"),
    [
        # An address is prose like any other: the original leaves its tag in the text.
        ("<address>Οδός 1<br>Αθήνα</address><p>x</p>", "Οδός 1  \nΑθήνα\n\nx"),
        # Each part of a list of terms has a line of its own.
        ("<dl><dt>T</dt><dd>D</dd></dl>", "<dl>\n<dt>T</dt>\n<dd>D</dd>\n</dl>"),
        # A quote that opens an item starts on the item's line.
        ("<ul><li><blockquote>q</blockquote></li></ul>", "- > q"),
        # What an item holds stays in it.
        (
            "<ul><li><details><summary>S</summary><div>b</div></details></li><li>x</li></ul>",
            "- <details><summary>S</summary>\n\n  b</details>\n- x",
        ),
        # A mark that ends where the next begins is one: `~~a~~~~b~~` strikes nothing.
        ("<p><s>a</s><s>b</s></p>", "~~ab~~"),
    ],
)
def test_where_ours_reads_better_than_the_original(html: str, markdown: str) -> None:
    assert convert(parse_html(html)) == markdown
