"""A consent sentence a form asks under, split around the privacy-policy link.

The label renders the link; Django stores the same words, unlinked, as the proof of consent.
"""

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class ConsentSentence:
    before: str
    privacy: str
    after: str


def consent_sentence_text(sentence: ConsentSentence) -> str:
    """The sentence as plain text: what the visitor read, link and all."""
    return f"{sentence.before}{sentence.privacy}{sentence.after}"
