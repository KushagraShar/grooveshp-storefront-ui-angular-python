import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { consentSentenceText } from './consent-sentence';
import type { ConsentSentence } from './consent-sentence';

/**
 * The newsletter consent sentence, per locale.
 *
 * Django stores the sentence verbatim as the proof of consent, so the
 * text the backend route sends (`backend/app/api/subscriptions.py`, from
 * `backend/app/shared/i18n/newsletter_consent.py`) must be the text the
 * form label showed (`app/components/page-section/newsletter-signup.ts`,
 * from here).
 *
 * It is no key of the locale files: a typed module is the same string in
 * every bundle, and `Record<SupportedLocale, …>` makes a missing
 * translation a type error rather than a silent fallback.
 *
 * A form that names its newsletter (a newsletter band's `topic`) asks for
 * consent to THAT newsletter, by the name Django gives it in the
 * request's language: the label renders the name from the availability
 * answer, and the server route reads the same answer from Django itself,
 * never from the browser. A form that names none asks for the store's
 * newsletter, in the sentence it always had.
 */
const NEWSLETTER_CONSENT: Record<SupportedLocale, ConsentSentence> = {
  el: {
    before:
      'Θέλω να λαμβάνω το ενημερωτικό δελτίο του καταστήματος με νέα ' +
      'προϊόντα και προσφορές. Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την ',
    privacy: 'Πολιτική Απορρήτου',
    after: '.',
  },
  en: {
    before:
      "I want to receive the store's newsletter with new products and " +
      'offers. I can unsubscribe at any time. Read the ',
    privacy: 'Privacy Policy',
    after: '.',
  },
};

const NAMED_NEWSLETTER_CONSENT: Record<SupportedLocale, (name: string) => ConsentSentence> = {
  el: (name) => ({
    before:
      `Θέλω να λαμβάνω το ενημερωτικό δελτίο «${name}» του καταστήματος. ` +
      'Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την ',
    privacy: 'Πολιτική Απορρήτου',
    after: '.',
  }),
  en: (name) => ({
    before: `I want to receive the store's newsletter “${name}”. ` + 'I can unsubscribe at any time. Read the ',
    privacy: 'Privacy Policy',
    after: '.',
  }),
};

function isSupportedLocale(locale: string): locale is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(locale);
}

/**
 * The sentence's parts in `locale` (the default locale's for any other):
 * for the newsletter called `newsletter`, or, without one, for the
 * store's newsletter.
 */
export function newsletterConsent(locale: string, newsletter?: string): ConsentSentence {
  const served = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  return newsletter === undefined ? NEWSLETTER_CONSENT[served] : NAMED_NEWSLETTER_CONSENT[served](newsletter);
}

/** The sentence as plain text — what the visitor read, link and all. */
export function newsletterConsentText(locale: string, newsletter?: string): string {
  return consentSentenceText(newsletterConsent(locale, newsletter));
}
