"""The page editor's addresses and caps, as far as the server reads them."""

from typing import Final

# A builder document's key, as Django names them: the theme, a section group, a template of a page type, or a page the
# store made.
BUILDER_DOCUMENT_KEY_PATTERN: Final = r"^(?:theme|(?:group|template|page):[a-z0-9][a-z0-9_-]{0,63})$"

# Django's largest page of a list.
BUILDER_DOCUMENTS_PAGE_SIZE: Final = 100

# The section groups the editor shows around every page, in the order the storefront draws them.
BUILDER_EDITOR_GROUPS: Final = ("header", "mobile", "footer")

# The editor's route, without a locale prefix (Django's admin sends staff here).
BUILDER_EDITOR_ROUTE: Final = "/_builder"

# Where a share-preview link opens, followed by the link's token.
BUILDER_SHARE_ROUTE: Final = "/_builder/preview"

# Where the editor previews the private pages, followed by the page's key: each is an alias of the real page.
BUILDER_PRIVATE_ROUTE: Final = "/_builder/template"

# Marks a request for a store page as the editor's preview (its canvas): only such a request, from a live staff
# session, may be framed, and only by the store's own pages (`builder_framing`).
BUILDER_CANVAS_QUERY: Final = "builder-canvas"

# The most working copies one preview asks for: the page shown and the section groups drawn around it.
BUILDER_PREVIEW_MAX_DOCUMENTS: Final = 1 + len(BUILDER_EDITOR_GROUPS)

# How many versions one page of a document's history holds.
BUILDER_VERSIONS_PAGE_SIZE: Final = 30
