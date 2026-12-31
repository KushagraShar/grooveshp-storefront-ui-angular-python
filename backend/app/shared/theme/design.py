"""The design system a storefront is drawn in."""

from typing import Final, Literal

# `volt` is the platform's default. `None` is a store with its own templates (webside), or no store at all.
type StorefrontDesign = Literal["volt"]

OWN_DESIGN_SCHEMAS: Final = frozenset({"webside"})


def resolve_design(tenant_schema: str | None) -> StorefrontDesign | None:
    """The design for a tenant's schema, or `None` to leave the base stylesheet untouched."""
    return None if not tenant_schema or tenant_schema in OWN_DESIGN_SCHEMAS else "volt"
