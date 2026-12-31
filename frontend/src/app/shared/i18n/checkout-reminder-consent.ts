import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { consentSentenceText } from './consent-sentence';
import type { ConsentSentence } from './consent-sentence';

/**
 * The sentence a guest ticks at the checkout to be reminded of the cart,
 * per locale: the label (`components/checkout/reminder-opt-in.ts`) reads it
 * here, and the route that sends it to Django as the proof of consent
 * (`backend/app/api/cart/checkout_reminder.py`) holds the same sentence
 * (`backend/app/shared/i18n/checkout_reminder_consent.py`).
 *
 * It asks for the reminders alone. The newsletter's sentence covers news
 * and offers, not a message about an abandoned cart, so the reminders have
 * a box of their own. It is in no store's text editor: it is the store's
 * legal promise.
 */
const CHECKOUT_REMINDER_CONSENT: Record<SupportedLocale, ConsentSentence> = {
  el: {
    before:
      'Θέλω το κατάστημα να μου στέλνει email υπενθύμισης για το καλάθι μου ' +
      'αν δεν ολοκληρώσω την παραγγελία. Μπορώ να διαγραφώ όποτε θέλω. ' +
      'Διάβασε την ',
    privacy: 'Πολιτική Απορρήτου',
    after: '.',
  },
  en: {
    before:
      'I want the store to email me reminders about my cart if I do not ' +
      'complete my order. I can unsubscribe at any time. Read the ',
    privacy: 'Privacy Policy',
    after: '.',
  },
};

function isSupportedLocale(locale: string): locale is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(locale);
}

/** The sentence's parts in `locale` (the default locale's for any other). */
export function checkoutReminderConsent(locale: string): ConsentSentence {
  return CHECKOUT_REMINDER_CONSENT[isSupportedLocale(locale) ? locale : DEFAULT_LOCALE];
}

/** The sentence as plain text — what the guest read, link and all. */
export function checkoutReminderConsentText(locale: string): string {
  return consentSentenceText(checkoutReminderConsent(locale));
}
