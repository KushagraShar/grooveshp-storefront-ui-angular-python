"""Names of the text catalogue that Django's editor and the storefront agree on."""

from typing import Final

# The catalogue namespace of the locale files under `i18n/locales/`: every store renders these.
GLOBAL_TEXT_NAMESPACE: Final = "global"

# The view of a store with no variant tree of its own, which is also what a schema the storefront does not know gets:
# schemas are tenant data.
DEFAULT_TEXT_VIEW: Final = "default"
