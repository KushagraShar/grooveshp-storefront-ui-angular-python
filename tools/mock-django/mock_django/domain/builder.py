"""The page builder: a store's documents with their drafts, versions and releases, and its media library."""

import hashlib
import json
from copy import deepcopy
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta

from ..clock import FAR_FUTURE, days_ago, now
from ..data import FOLDER, read_json
from ..http import ApiError, Row, find, not_found
from ..media import UPLOADS
from .brand_guide import BrandGuide

STAFF: Row = {"id": 7, "name": "Μαρία"}
STAFF_TOKEN = "demo-staff-token"
# What the admin's "Edit storefront" would mint, by the role it signs in with.
TICKETS = {"demo-staff": "owner", "demo-viewer": "staff"}
STAFF_SESSION = timedelta(hours=8)
# What the translations call the document itself.
DOCUMENT_NODE = "@document"
EMPTY: Row = {"sections": {}, "order": []}
SEEDED = {
    "group:header": "header",
    "group:mobile": "mobile",
    "group:footer": "footer",
    "template:home": "home",
    "template:about": "about",
    "template:vision": "vision",
    "page:our-story": "our-story",
    # One of each section and of each element, as the editor adds it.
    "page:all-sections": "all-sections",
    "page:all-elements": "all-elements",
}
# The template that a request for a published page without its kind names first.
KINDS = ("template", "page")


@dataclass
class Document:
    key: str
    draft: Row
    i18n: Row = field(default_factory=dict)
    revision: int = 1
    versions: list[Row] = field(default_factory=list)
    # The number of the version visitors see.
    published: int | None = None

    @property
    def kind(self) -> str:
        return self.key.partition(":")[0]

    @property
    def name(self) -> str:
        return self.key.partition(":")[2]


@dataclass
class Builder:
    """One store's builder."""

    documents: dict[str, Document] = field(default_factory=dict)
    releases: list[Row] = field(default_factory=list)
    schedules: list[Row] = field(default_factory=list)
    # What a share link shows, by its token.
    shared: dict[str, Row] = field(default_factory=dict)
    assets: list[Row] = field(default_factory=list)
    brand_guide: BrandGuide = field(default_factory=lambda: BrandGuide(STAFF))

    def __post_init__(self) -> None:
        for key, name in SEEDED.items():
            seed = json.loads((FOLDER / "documents" / f"{name}.json").read_text(encoding="utf-8"))
            document = Document(key=key, draft=seed["document"], i18n=seed["i18n"])
            self.documents[key] = document
            self.keep_version(document, "publish", "")
            document.published = 1
        self.add_release(list(SEEDED), "Πρώτη δημοσίευση")
        self.assets = [_asset(row) for row in read_json("media.json")]

    # Documents

    def document(self, key: str) -> Document:
        if key not in self.documents:
            raise not_found("No BuilderDocument matches the given query.")
        return self.documents[key]

    def summary(self, document: Document) -> Row:
        published = self.version(document, document.published) if document.published else None
        saved = (document.draft, document.i18n)
        return {
            "key": document.key,
            "kind": document.kind,
            "draftRevision": document.revision,
            "updatedAt": now(),
            "updatedBy": STAFF,
            "agent": None,
            "publishedVersion": document.published,
            "hasUnpublishedChanges": published is None or (published["data"], published["i18n"]) != saved,
        }

    def detail(self, document: Document) -> Row:
        texts = {"draft": document.draft, "i18n": document.i18n, "draftCatalogueHash": ""}
        return {**self.summary(document), **texts}

    def save(self, key: str, body: Row, revision: str | None) -> Document:
        """Saves a draft over the revision the editor read; the first save of a page creates it."""
        document = self.documents.get(key)
        current = document.revision if document else 0
        if (revision or "0").strip('"') != str(current):
            state = {"currentRevision": current, "updatedBy": STAFF, "updatedAt": now(), "agent": None}
            raise ApiError(409, "Someone has saved this document meanwhile.", "revision_conflict", **state)
        if document is None:
            document = self.documents[key] = Document(key=key, draft=EMPTY, revision=0)
        document.draft = body["draft"]
        document.i18n = body.get("i18n") or {}
        document.revision += 1
        return document

    def keep_version(self, document: Document, kind: str, note: str, restored: int | None = None) -> Row:
        data = json.dumps(document.draft, ensure_ascii=False)
        number = len(document.versions) + 1
        version = {
            "id": number,
            "number": number,
            "kind": kind,
            "restoredFrom": restored,
            "note": note,
            "createdAt": now(),
            "createdBy": STAFF,
            "agent": None,
            "assistant": False,
            "sizeBytes": len(data.encode()),
            "blockTypes": sorted({section["type"] for section in document.draft["sections"].values()}),
            "catalogueHash": "",
            "data": deepcopy(document.draft),
            "i18n": deepcopy(document.i18n),
            "refs": {},
        }
        document.versions.append(version)
        return version

    def version(self, document: Document, number: int) -> Row:
        return find(document.versions, lambda row: row["number"] == number)

    def restore(self, document: Document, number: int) -> Document:
        old = self.version(document, number)
        document.draft, document.i18n = deepcopy(old["data"]), deepcopy(old["i18n"])
        document.revision += 1
        self.keep_version(document, "restore", "", number)
        return document

    # Releases

    def add_release(self, changed: list[str], note: str) -> Row:
        number = len(self.releases) + 1
        live = [document for document in self.documents.values() if document.published]
        release = {
            "id": number,
            "number": number,
            "publishedAt": now(),
            "publishedBy": STAFF,
            "note": note,
            "rolledBackFrom": None,
            "versions": {document.key: document.published for document in live},
            "documents": [
                {"key": document.key, "versionNumber": document.published, "changed": document.key in changed}
                for document in live
            ],
        }
        self.releases.append(release)
        return release

    def publish(self, keys: list[str], note: str) -> Row:
        for key in keys:
            document = self.document(key)
            document.published = self.keep_version(document, "publish", note)["number"]
        return self.add_release(keys, note)

    def index(self, locale: str) -> Row:
        live = [document for document in self.documents.values() if document.published]
        return {
            "release": len(self.releases),
            "locale": locale,
            "theme": None,
            "groups": {row.name: self.resolved(row, locale) for row in live if row.kind == "group"},
            "pages": [{"key": row.name, "kind": row.kind, "updatedAt": now()} for row in live if row.kind in KINDS],
            "embeddedVideos": [],
        }

    def published_page(self, name: str, locale: str) -> Row:
        keys = (f"{kind}:{name}" for kind in KINDS)
        documents = (self.documents[key] for key in keys if key in self.documents)
        document = next((document for document in documents if document.published), None)
        if document is None:
            raise ApiError(404, "This page is not published.", "page_not_published")
        return self._page_answer(locale, {}, self.resolved(document, locale))

    def resolved(self, document: Document, locale: str) -> Row:
        version = self.version(document, document.published or 0)
        texts = in_language(version["data"], version["i18n"], locale)
        return {"key": document.key, "version": version["number"], **texts}

    def preview(self, page: str, locale: str, copies: Row) -> Row:
        """A page as the editor has it now: the copies it sent, and the drafts of what it did not."""
        drafts = {document.key: (document.draft, document.i18n) for document in self.documents.values()}
        drafts |= {key: (copy["draft"], copy.get("i18n") or {}) for key, copy in copies.items()}
        key = next((f"{kind}:{page}" for kind in KINDS if f"{kind}:{page}" in drafts), None)
        if key is None:
            raise ApiError(404, "This page does not exist.", "page_not_published")
        shown = {
            name: {"key": name, "version": 0, **in_language(*draft, locale)}
            for name, draft in drafts.items()
            if name == key or name.startswith("group:")
        }
        groups = {name.partition(":")[2]: document for name, document in shown.items() if name != key}
        return self._page_answer(locale, groups, shown[key])

    def _page_answer(self, locale: str, groups: Row, page: Row) -> Row:
        release = {"release": len(self.releases), "locale": locale, "theme": None}
        return {**release, "groups": groups, "page": page, "embeddedVideos": []}

    def share(self, body: Row) -> Row:
        """A link to the drafts as they are now: what is saved later does not show under it."""
        number = len(self.shared) + 1
        copies = {key: {"draft": deepcopy(row.draft), "i18n": deepcopy(row.i18n)} for key, row in self._named(body)}
        token = f"demo-preview-{number}"
        self.shared[token] = {"link": preview_link(number, body), "copies": copies}
        return {**self.shared[token]["link"], "token": token}

    def _named(self, body: Row) -> list[tuple[str, Document]]:
        return [(key, self.document(key)) for key in body["documents"]]

    def shared_copies(self, token: str) -> Row:
        if token not in self.shared:
            raise not_found("This link is no longer open.")
        return self.shared[token]["copies"]

    # Media

    def asset(self, number: int) -> Row:
        return find(self.assets, lambda row: row["id"] == number)

    def add_asset(self, content: bytes, name: str, size: tuple[int, int], mime: str) -> Row:
        """Keeps an upload; the same bytes again are the asset they were."""
        digest = hashlib.sha256(content).hexdigest()
        known = next((row for row in self.assets if row.get("digest") == digest), None)
        if known:
            return {**known, "duplicate": True}
        number = max((row["id"] for row in self.assets), default=0) + 1
        asset = _asset({"id": number, "name": name, "size": size, "el": "", "en": ""})
        asset.update(mime=mime, sizeBytes=len(content), digest=digest, uploadedBy=STAFF)
        self.assets.append(asset)
        return {**asset, "duplicate": False}


def staff_session(ticket: str) -> Row:
    """Exchanges a ticket. The session ends by the real clock, since the cookie that keeps it does."""
    if ticket not in TICKETS:
        raise ApiError(400, "This link has been used or has expired.", "invalid_ticket")
    ends = datetime.now(UTC) + STAFF_SESSION
    staff = {**STAFF, "role": TICKETS[ticket]}
    return {"expiresAt": ends.isoformat(), "staff": staff, "token": f"{STAFF_TOKEN}-{staff['role']}"}


def in_language(document: Row, i18n: Row, locale: str) -> Row:
    """The document with each text in the language asked for, or its own where that has none."""
    texts = i18n.get(locale, {})

    def translated(number: str, node: Row) -> Row:
        node = deepcopy(node)
        for pointer, value in texts.get(number, {}).items():
            *path, last = pointer.strip("/").split("/")
            target = node["settings"]
            for part in path:
                target = target.setdefault(part, {})
            target[last] = value
        if "blocks" in node:
            node["blocks"] = {child: translated(child, block) for child, block in node["blocks"].items()}
        return node

    sections = {number: translated(number, node) for number, node in document["sections"].items()}
    # A page may have settings of its own, for search engines; most kinds have none.
    own = translated(DOCUMENT_NODE, {"settings": document["settings"]}) if "settings" in document else {}
    return {**own, "sections": sections, "order": document["order"]}


def public_asset(asset: Row, locale: str) -> Row:
    copied = "id path width height mime focalX focalY".split()
    return {**{name: asset[name] for name in copied}, "alt": asset["alt"].get(locale) or asset["alt"].get("el", "")}


def staff_asset(asset: Row) -> Row:
    return {name: value for name, value in asset.items() if name != "digest"}


def scheduled(number: int, body: Row) -> Row:
    return {
        "id": number,
        "scheduledFor": body["scheduledFor"],
        "status": "pending",
        "documents": body["documents"],
        "note": body.get("note", ""),
        "scheduledBy": STAFF,
        "executedAt": None,
        "release": None,
        "failure": None,
        "acknowledgedAt": None,
    }


def preview_link(number: int, body: Row) -> Row:
    who = {"createdBy": STAFF, "agent": None, "createdAt": now(), "expiresAt": FAR_FUTURE}
    return {"id": number, "documents": body["documents"], "note": body.get("note", ""), **who}


def same_revisions(builder: Builder, revisions: Row) -> None:
    """Refuses to publish or share a draft other than the one the editor shows."""
    for key, revision in revisions.items():
        if builder.document(key).revision != revision:
            raise ApiError(409, "Someone has saved this document meanwhile.", "revision_conflict")


def _asset(row: Row) -> Row:
    width, height = row["size"]
    return {
        "id": row["id"],
        "path": f"{UPLOADS}/builder/{row['name']}.jpg",
        "width": width,
        "height": height,
        "mime": "image/jpeg",
        "sizeBytes": width * height // 8,
        "focalX": 0.5,
        "focalY": 0.5,
        "alt": {"el": row["el"], "en": row["en"]},
        "uploadedBy": None,
        "usedBy": [],
        "createdAt": days_ago(60),
        "updatedAt": days_ago(60),
    }
