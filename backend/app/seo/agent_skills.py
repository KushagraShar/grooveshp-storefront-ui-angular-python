"""The skills the storefront offers an agent in the visitor's browser (WebMCP), as texts it can read."""

from dataclasses import dataclass
from string import Template
from typing import Final, Literal


@dataclass(frozen=True, slots=True)
class AgentSkill:
    """One skill. `$store` and `$site` in its texts stand for the name and the origin of the store that is asked."""

    name: str
    type: Literal["imperative_api", "browser_navigation"]
    description: str
    body: str

    @property
    def path(self) -> str:
        """Without `.md`, which would be the address of a page's Markdown twin."""
        return f"/.well-known/agent-skills/{self.name}/skill"

    def description_for(self, store: str) -> str:
        return Template(self.description).substitute(store=store)

    def body_for(self, store: str, site: str) -> str:
        return Template(self.body).substitute(store=store, site=site)


_CATALOG_SEARCH: Final = AgentSkill(
    name="catalog-search",
    type="imperative_api",
    description="Search the $store catalog (products, blog posts, categories) and open the matching results page. "
    "Available client-side via navigator.modelContext.",
    body="""\
# catalog-search

Search the $store catalog and navigate to the results page.

## How to invoke

When running inside a WebMCP-aware browser on $site:

```js
await navigator.modelContext.tools.search.execute({ query: 'Greek search term' })
```

The tool navigates the active tab to `/search?query=<term>`. Greek and
English search terms are both supported (Meilisearch with Greeklish
expansion runs on the backend).

## Inputs

- `query` (string, required) — free-text search query.

## Output

Triggers client-side router navigation to the search results page.
""",
)

_CATALOG_PRODUCTS: Final = AgentSkill(
    name="catalog-products",
    type="browser_navigation",
    description="List $store products by category, or open a single product detail page by slug.",
    body="""\
# catalog-products

Browse the $store catalog.

## How to invoke

Use the WebMCP `list_categories` tool to filter the storefront by
category slug:

```js
await navigator.modelContext.tools.list_categories.execute({ category: 'sneakers' })
```

Or `open_product` to navigate directly to a product detail page:

```js
await navigator.modelContext.tools.open_product.execute({ slug: 'product-slug' })
```

## Inputs

- `category` (string, optional) — category slug taken from the catalog.
- `slug` (string, required for `open_product`) — product slug or numeric id.

## Output

Triggers client-side router navigation.
""",
)

AGENT_SKILLS: Final[dict[str, AgentSkill]] = {skill.name: skill for skill in (_CATALOG_SEARCH, _CATALOG_PRODUCTS)}
