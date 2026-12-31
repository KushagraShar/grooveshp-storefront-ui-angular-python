"""The cookie that keeps the language a shopper left for Viva's payment page in.

Strictly necessary: it serves the payment the shopper asked for, holds a language and nothing about
them, and is sent to the return address only (``app/core/payment_language.py``).
"""

PAYMENT_LANGUAGE_COOKIE = "payment_language"

# A day: Viva takes a payment on a link for at most 65534 s, so nobody comes back later than this.
PAYMENT_LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24
