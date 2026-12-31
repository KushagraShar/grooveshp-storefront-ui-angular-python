"""How a store writes: the guide that its staff keeps for the builder's assistant."""

from copy import deepcopy
from dataclasses import dataclass, field

from ..clock import now
from ..http import ApiError, Row, find
from ..text import LOCALES

LIMITS = {
    "maxAboutLength": 600,
    "maxToneLength": 800,
    "maxAvoidLength": 800,
    "maxExamples": 5,
    "maxExampleLength": 300,
    "maxNeverTranslate": 100,
    "maxNeverTranslateLength": 64,
}
UNWRITTEN = {"about": "", "tone": "", "avoid": "", "examples": []}


@dataclass
class BrandGuide:
    staff: Row
    history: list[Row] = field(default_factory=list)

    def current(self) -> Row:
        return self.shown(self.history[-1]) if self.history else self.shown(_guide({}, 0, None))

    def shown(self, guide: Row) -> Row:
        return {**guide, "servedLanguages": list(LOCALES), "limits": LIMITS}

    def at(self, number: int) -> Row:
        return find(self.history, lambda row: row["revision"] == number)

    def entries(self) -> list[Row]:
        fields = ("revision", "updatedAt", "updatedBy")
        return [{"id": row["revision"], **{name: row[name] for name in fields}} for row in reversed(self.history)]

    def save(self, body: Row, revision: str | None) -> Row:
        current = len(self.history)
        if (revision or "0").strip('"') != str(current):
            state = {"currentRevision": current, "updatedBy": self.staff, "updatedAt": now(), "agent": None}
            raise ApiError(409, "Someone has saved the guide meanwhile.", "revision_conflict", **state)
        self.history.append(_guide(body, current + 1, self.staff))
        return self.current()

    def restore(self, number: int, revision: str | None) -> Row:
        return self.save(self.at(number), revision)


def _guide(body: Row, revision: int, by: Row | None) -> Row:
    return {
        "revision": revision,
        "formOfAddress": body.get("formOfAddress", "informal"),
        "neverTranslate": list(body.get("neverTranslate", [])),
        "languages": {language: UNWRITTEN | deepcopy(texts) for language, texts in body.get("languages", {}).items()},
        "updatedAt": now() if by else None,
        "updatedBy": by,
    }
