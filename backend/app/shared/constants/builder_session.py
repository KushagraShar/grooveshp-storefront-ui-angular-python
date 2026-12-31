"""How a staff member's page-builder session is kept and sent."""

from typing import Final

# Their own sealed, HttpOnly cookie, apart from the customer session. The `__Host-` prefix makes a browser refuse it
# unless it is Secure, set from this host, with no Domain and `Path=/`, so a sibling subdomain cannot plant it.
BUILDER_SESSION_COOKIE: Final = "__Host-builder-session"

# The `Authorization` scheme of a staff token. Not `Bearer`: that keyword belongs to the customer tokens in Django.
BUILDER_STAFF_AUTH_SCHEME: Final = "StaffBearer"
