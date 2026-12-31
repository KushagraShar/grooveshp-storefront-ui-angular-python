"""The newsletter consent sentence, per locale.

Django stores the sentence word for word as the proof of consent, so the text the server sends must be the text the
form's label showed. The storefront's label keeps the same sentences (`frontend`); `tests/accounts` pins them here.

A form that names its newsletter asks for consent to THAT newsletter, by the name Django gives it in the request's
language, never by one from the browser. A form that names none asks for the store's newsletter.
"""

from app.shared.i18n.consent_sentence import ConsentSentence, consent_sentence_text
from app.shared.i18n.locales import DEFAULT_LOCALE

_NEWSLETTER_CONSENT: dict[str, ConsentSentence] = {
    "el": ConsentSentence(
        before=(
            "Θέλω να λαμβάνω το ενημερωτικό δελτίο του καταστήματος με νέα "
            "προϊόντα και προσφορές. Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την "
        ),
        privacy="Πολιτική Απορρήτου",
        after=".",
    ),
    "en": ConsentSentence(
        before=(
            "I want to receive the store's newsletter with new products and "
            "offers. I can unsubscribe at any time. Read the "
        ),
        privacy="Privacy Policy",
        after=".",
    ),
}

_NAMED_NEWSLETTER_BEFORE: dict[str, str] = {
    "el": (
        "Θέλω να λαμβάνω το ενημερωτικό δελτίο «{name}» του καταστήματος. Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την "
    ),
    "en": "I want to receive the store's newsletter “{name}”. I can unsubscribe at any time. Read the ",
}


def newsletter_consent(locale: str, newsletter: str | None = None) -> ConsentSentence:
    """The sentence's parts in `locale` (the default locale's for any other).

    For the newsletter called `newsletter`, or, without one, for the store's newsletter.
    """
    served = locale if locale in _NEWSLETTER_CONSENT else DEFAULT_LOCALE
    sentence = _NEWSLETTER_CONSENT[served]
    if newsletter is None:
        return sentence
    before = _NAMED_NEWSLETTER_BEFORE[served].replace("{name}", newsletter)
    return ConsentSentence(before=before, privacy=sentence.privacy, after=sentence.after)


def newsletter_consent_text(locale: str, newsletter: str | None = None) -> str:
    """The sentence as plain text: what the visitor read, link and all."""
    return consent_sentence_text(newsletter_consent(locale, newsletter))
