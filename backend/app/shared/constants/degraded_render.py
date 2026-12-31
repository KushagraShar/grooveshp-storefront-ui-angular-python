"""How a page rendered with a fallback says so.

The store's texts, its theme or a section's data could not be loaded, so the build's defaults stand in or the page goes
without them. Such a page must reach no cache, neither ours, the edge nor a browser, or the fallback would outlive the
failure it stands in for: the Angular server names it in this header of its answer, and the gateway takes it off, keeps
the page out of every cache and renders again for the next visitor.
"""

from typing import Final

DEGRADED_RENDER_HEADER: Final = "x-degraded-render"
