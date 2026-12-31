import { CART_NOTICE_COOKIE } from '@shared/constants/cart-notice';
import { MARKETING_OPT_OUT_COOKIE } from '@shared/constants/marketing-opt-out';
import { PAYMENT_LANGUAGE_COOKIE } from '@shared/constants/payment-language';
import { REFERRAL_COOKIE } from '@shared/constants/referral';
import type { Cookie, ModuleOptions } from './types';

const category = (id: string, name = id): Cookie =>
  ({ id, name: `cookies.${name}`, description: `cookies.${name}_description`, targetCookieIds: [] });

/** The categories the consent banner asks about, and the cookies the answer is kept in. */
export const COOKIE_CONTROL_OPTIONS: ModuleOptions = {
  cookies: {
    necessary: [
      {
        ...category('n', 'necessary'),
        // `REFERRAL_COOKIE`: the invitation a visitor brought to get a reward they asked for, kept until they sign up, and set
        // only while the store rewards the invited friend.
        // `MARKETING_OPT_OUT_COOKIE`: the visitor's own legal refusal of marketing email, kept while they sign up through a
        // provider. It tracks nothing.
        // `PAYMENT_LANGUAGE_COOKIE`: the language a shopper left for Viva's payment page in, so the page they come back to is
        // in it. It holds nothing else, for a day at most.
        // `CART_NOTICE_COOKIE`: that products did not fit in the shopper's cart, on its way to the page that says it and drops
        // the cookie.
        targetCookieIds: [
          'i18n_redirected', 'ncc_c', 'ncc_e', 'ncc_s', REFERRAL_COOKIE, MARKETING_OPT_OUT_COOKIE, PAYMENT_LANGUAGE_COOKIE,
          CART_NOTICE_COOKIE,
        ],
      },
      category('functionality_storage'),
    ],
    optional: [
      category('ad_storage'), category('ad_user_data'), category('ad_personalization'), category('analytics_storage'),
      category('personalization_storage'),
    ],
  },
  cookieExpiryOffsetMs: 1000 * 60 * 60 * 24 * 365,
  cookieNameIsConsentGiven: 'ncc_c',
  cookieNameCookiesEnabledIds: 'ncc_e',
  cookieNameConsentServices: 'ncc_s',
  cookieOptions: { path: '/', readonly: false, sameSite: 'strict' },
};
