"""A shopper's invitation: the ``?ref=<code>`` of a friend's share link.

It is kept in this browser until the shopper signs up, then sent to Django with every request that
can create the account or prove its address.
"""

import re

# The query param of the share link Django builds (``SHARE_PARAMETER``).
REFERRAL_PARAM = "ref"

# A strictly necessary cookie: the visitor brought the code to get a reward they asked for.
REFERRAL_COOKIE = "referral-code"

# The request header Django reads the code from (``CODE_HEADER``).
REFERRAL_HEADER = "X-Referral-Code"

# Thirty days: the time to make the account and open its confirmation email.
REFERRAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

# What Django's ``ReferralCode.code`` column can hold. Anything else is no code: it is never stored
# and never reaches a header, where a stray byte would fail the signup it rides on.
# ``\Z``, not ``$``, which would let a trailing newline through.
REFERRAL_CODE_PATTERN = re.compile(r"^[a-z0-9]{1,20}\Z", re.IGNORECASE | re.ASCII)
