"""The sentence a guest ticks at the checkout to be reminded of the cart, per locale.

It asks for the reminders alone (the newsletter's sentence does not cover a message about an
abandoned cart). It is the store's legal promise, so it is in no store's text editor. The Angular
label keeps the same words; what Django records as proof is what this module says.
"""

from app.shared.i18n.consent_sentence import ConsentSentence, consent_sentence_text
from app.shared.i18n.locales import DEFAULT_LOCALE

_CHECKOUT_REMINDER_CONSENT: dict[str, ConsentSentence] = {
    "el": ConsentSentence(
        before=(
            "Θέλω το κατάστημα να μου στέλνει email υπενθύμισης για το καλάθι μου "
            "αν δεν ολοκληρώσω την παραγγελία. Μπορώ να διαγραφώ όποτε θέλω. "
            "Διάβασε την "
        ),
        privacy="Πολιτική Απορρήτου",
        after=".",
    ),
    "en": ConsentSentence(
        before=(
            "I want the store to email me reminders about my cart if I do not "
            "complete my order. I can unsubscribe at any time. Read the "
        ),
        privacy="Privacy Policy",
        after=".",
    ),
}


def checkout_reminder_consent(locale: str) -> ConsentSentence:
    """The sentence's parts in ``locale`` (the default locale's for any other)."""
    return _CHECKOUT_REMINDER_CONSENT.get(locale, _CHECKOUT_REMINDER_CONSENT[DEFAULT_LOCALE])


def checkout_reminder_consent_text(locale: str) -> str:
    """The sentence as plain text: what the guest read, link and all."""
    return consent_sentence_text(checkout_reminder_consent(locale))
