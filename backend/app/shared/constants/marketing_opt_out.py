"""A shopper's refusal of marketing email, ticked on a sign-up form and carried through a sign-up with a provider.

That sign-up leaves the form behind and may make the account with no form at all.
"""

MARKETING_OPT_OUT_COOKIE = "marketing-opt-out"
"""Strictly necessary: it keeps the visitor's own legal choice (Law 3471/2006 art. 11(3)) and tracks nothing.

The browser writes it only when a provider is chosen with the box ticked; it goes as soon as anyone signs in here.
"""

MARKETING_OPT_OUT_REFUSED = "refused"
"""The cookie's one value; without a refusal there is no cookie."""

MARKETING_OPT_OUT_HEADER = "X-Marketing-Opt-Out"
"""The request header Django reads the refusal from, as `1`."""
