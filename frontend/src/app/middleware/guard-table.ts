import type { Guard } from '@core/routing/navigation';
import navigationTarget from './0.navigation-target';
import privatePreview from './0.private-preview';
import sharePreview from './0.share-preview';
import auth from './auth';
import designLayout from './design-layout';
import identity from './identity';
import localeAvailable from './locale-available';
import savedLanguage from './saved-language';

/** Asked before every page, in this order. */
export const GLOBAL_GUARDS: readonly Guard[] = [
  navigationTarget, privatePreview, sharePreview, auth, designLayout, identity, localeAvailable, savedLanguage,
];

/** Asked before the pages that name them (`meta.middleware`). */
export const NAMED_GUARDS: Record<string, () => Promise<Guard>> = {
  'account-reviews-enabled': () => import('./account-reviews-enabled').then(guard => guard.default),
  'b2b-enabled': () => import('./b2b-enabled').then(guard => guard.default),
  'blog-enabled': () => import('./blog-enabled').then(guard => guard.default),
  'builder-preview-token': () => import('./builder-preview-token').then(guard => guard.default),
  'cart-enabled': () => import('./cart-enabled').then(guard => guard.default),
  'catalogue-enabled': () => import('./catalogue-enabled').then(guard => guard.default),
  'checkout-admission': () => import('./checkout-admission').then(guard => guard.default),
  'customer-accounts-enabled': () => import('./customer-accounts-enabled').then(guard => guard.default),
  'favourites-enabled': () => import('./favourites-enabled').then(guard => guard.default),
  'feedback-enabled': () => import('./feedback-enabled').then(guard => guard.default),
  'gift-cards-enabled': () => import('./gift-cards-enabled').then(guard => guard.default),
  'guest': () => import('./guest').then(guard => guard.default),
  'info-slug': () => import('./info-slug').then(guard => guard.default),
  'loyalty-enabled': () => import('./loyalty-enabled').then(guard => guard.default),
  'newsletter-enabled': () => import('./newsletter-enabled').then(guard => guard.default),
  'promotions-enabled': () => import('./promotions-enabled').then(guard => guard.default),
};
