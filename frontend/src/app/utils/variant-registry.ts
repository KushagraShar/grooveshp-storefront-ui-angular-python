import type { Type } from '@angular/core';
import type { ComponentLoader } from '@core/lazy-component';
import type { BlogCategory, BlogPost, ProductCard, ProductCategory } from '@shared/openapi/types.gen';
import { resolveDesign } from '@shared/theme/design';
import { lazyComponent } from './async-component';
import type { HeroSlidesInput } from './hero-slides';
import type { CategoryTileTexts } from './product-rail';

/**
 * Per-tenant CHROME and PAGE-BODY registry.
 *
 * The page builder resolves section variants through `componentRegistry`
 * (`<type>@<schema>` → `<type>` → skipped). Chrome and page bodies are
 * the opposite shape: a default MUST exist, a variant is the exception,
 * and nothing is lazily hydrated (chrome is above the fold on every
 * route; a body IS the page). Same idea, different contract — hence a
 * second registry rather than more entries in the first.
 *
 * Every page of `app/pages/` is a thin shell: it renders
 * `resolvePage(key, schema)`. Everything
 * a visitor sees lives in `app/components/storefront/` (the platform
 * default) or in `app/components/variants/<schema>/` (a tenant that
 * keeps, or specifies, its own design). Which body a tenant gets is a
 * presentation concern resolved here at runtime; routes, middleware and
 * robots rules never fork.
 *
 * Everything is a lazy chunk: `error.ts` imports this file and is part of
 * the first script of every page, so a static component import here would
 * land in that script.
 */

export type ChromeKey =
  | 'navbar'
  | 'footer'
  | 'mobile_nav'
  | 'checkout_header'
  | 'checkout_frame'
  | 'account_shell'
  | 'auth_frame'
  | 'cookie_consent'
  | 'assistant'
  | 'page_frame';

/**
 * Optional chrome: only designs listed in `optionalChrome` mount it;
 * every other design gets `null` and downloads no chunk or stylesheet
 * for it.
 */
export type OptionalChromeKey = 'accessibility_toolbar';

export type PageKey =
  | 'home'
  | 'products'
  | 'products-category'
  | 'product'
  | 'search'
  | 'blog'
  | 'blog-post'
  | 'blog-category'
  | 'blog-author'
  | 'blog-categories'
  | 'offers'
  | 'gift-cards'
  | 'gift-cards-success'
  | 'loyalty-program'
  | 'cart-page'
  | 'cart'
  | 'checkout'
  | 'confirmation-page'
  | 'checkout-success'
  | 'template-page'
  | 'message-page'
  | 'brand-page'
  | 'legal'
  | 'info'
  | 'custom-page'
  | 'error'
  | 'login'
  | 'login-code'
  | 'login-code-confirm'
  | 'signup'
  | 'signup-passkey'
  | 'signup-passkey-create'
  | 'password-reset'
  | 'password-reset-key'
  | 'verify-email'
  | 'provider-callback'
  | 'provider-signup'
  | '2fa-authenticate-totp'
  | '2fa-authenticate-webauthn'
  | '2fa-authenticate-recovery-codes'
  | 'newsletter-confirm'
  | 'product-alert-confirm'
  | 'email-unsubscribe'
  | 'account'
  | 'account-2fa'
  | 'account-2fa-recovery-codes-generate'
  | 'account-2fa-recovery-codes'
  | 'account-2fa-totp-activate'
  | 'account-2fa-totp-deactivate'
  | 'account-2fa-webauthn-add'
  | 'account-2fa-webauthn'
  | 'account-addresses-id-edit'
  | 'account-addresses'
  | 'account-addresses-new'
  | 'account-business'
  | 'account-email'
  | 'account-favourites-posts'
  | 'account-favourites-products'
  | 'account-gift-cards'
  | 'account-loyalty'
  | 'account-notifications'
  | 'account-orders-id'
  | 'account-orders'
  | 'account-password-change'
  | 'account-providers'
  | 'account-reviews'
  | 'account-security'
  | 'account-sessions'
  | 'account-settings'
  | 'account-settings-privacy'
  | 'account-subscriptions'
  | 'reauthenticate'
  | 'reauthenticate-code'
  | 'reauthenticate-code-confirm'
  | '2fa-reauthenticate-totp'
  | '2fa-reauthenticate-webauthn'
  | '2fa-reauthenticate-recovery-codes';

/**
 * The bodies of the pages a mail's or a payment's own address opens, which `components/storefront/message-page.ts`
 * draws.
 */
export type MessagePageKey = Extract<
  PageKey,
  'newsletter-confirm' | 'product-alert-confirm' | 'email-unsubscribe' | 'gift-cards-success'
>;

const lazy = (loader: ComponentLoader) => lazyComponent(loader);

const chromeDefaults: Record<ChromeKey, Type<unknown>> = {
  navbar: lazy(() => import('@app/components/chrome/navbar').then((m) => m.ChromeNavbar)),
  footer: lazy(() => import('@app/components/chrome/footer').then((m) => m.ChromeFooter)),
  mobile_nav: lazy(() => import('@app/components/mobile-bottom-nav').then((m) => m.MobileBottomNav)),
  checkout_header: lazy(() => import('@app/components/chrome/checkout-header').then((m) => m.ChromeCheckoutHeader)),
  checkout_frame: lazy(() => import('@app/components/chrome/checkout-frame').then((m) => m.ChromeCheckoutFrame)),
  account_shell: lazy(() => import('@app/components/chrome/account-shell').then((m) => m.ChromeAccountShell)),
  auth_frame: lazy(() => import('@app/components/chrome/auth-frame').then((m) => m.ChromeAuthFrame)),
  cookie_consent: lazy(() => import('@app/components/chrome/cookie-consent').then((m) => m.ChromeCookieConsent)),
  assistant: lazy(() => import('@app/components/chrome/assistant').then((m) => m.ChromeAssistant)),
  page_frame: lazy(() => import('@app/components/chrome/page-frame').then((m) => m.ChromePageFrame)),
};

// Every design gathers the sign-in and two-step pages into one Security
// page; their own routes show it too.
const securityPage = lazy(() =>
  import('@app/components/storefront/account/security').then((m) => m.StorefrontAccountSecurity),
);
const websideSecurityPage = lazy(() =>
  import('@app/components/variants/webside/storefront/account/security').then(
    (m) => m.WebsideStorefrontAccountSecurity,
  ),
);

const pageDefaults: Record<PageKey, Type<unknown>> = {
  home: lazy(() => import('@app/components/storefront/home').then((m) => m.StorefrontHome)),
  products: lazy(() => import('@app/components/storefront/products-index').then((m) => m.StorefrontProductsIndex)),
  'products-category': lazy(() =>
    import('@app/components/storefront/products-category').then((m) => m.StorefrontProductsCategory),
  ),
  // One page body for every design, in the file of each design's anchor (it says why).
  product: lazy(() =>
    import('@app/components/storefront/product/main').then((m) => m.ProductPage),
  ),
  search: lazy(() => import('@app/components/storefront/search-page').then((m) => m.StorefrontSearchPage)),
  blog: lazy(() => import('@app/components/storefront/blog-index').then((m) => m.StorefrontBlogIndex)),
  'blog-post': lazy(() => import('@app/components/storefront/blog-post').then((m) => m.StorefrontBlogPost)),
  'blog-category': lazy(() => import('@app/components/storefront/blog-category').then((m) => m.StorefrontBlogCategory)),
  'blog-author': lazy(() => import('@app/components/storefront/blog-author').then((m) => m.StorefrontBlogAuthor)),
  'blog-categories': lazy(() =>
    import('@app/components/storefront/blog-categories').then((m) => m.StorefrontBlogCategories),
  ),
  offers: lazy(() => import('@app/components/storefront/offers').then((m) => m.StorefrontOffers)),
  'gift-cards': lazy(() => import('@app/components/storefront/gift-cards').then((m) => m.StorefrontGiftCards)),
  'gift-cards-success': lazy(() =>
    import('@app/components/storefront/gift-cards-success').then((m) => m.StorefrontGiftCardsSuccess),
  ),
  'loyalty-program': lazy(() =>
    import('@app/components/storefront/loyalty-program').then((m) => m.StorefrontLoyaltyProgram),
  ),
  'cart-page': lazy(() => import('@app/components/storefront/cart-page').then((m) => m.StorefrontCartPage)),
  cart: lazy(() => import('@app/components/storefront/cart').then((m) => m.StorefrontCart)),
  checkout: lazy(() => import('@app/components/storefront/checkout').then((m) => m.StorefrontCheckout)),
  'confirmation-page': lazy(() =>
    import('@app/components/storefront/confirmation-page').then((m) => m.StorefrontConfirmationPage),
  ),
  'checkout-success': lazy(() =>
    import('@app/components/storefront/checkout-success').then((m) => m.StorefrontCheckoutSuccess),
  ),
  'template-page': lazy(() => import('@app/components/storefront/template-page').then((m) => m.StorefrontTemplatePage)),
  'message-page': lazy(() => import('@app/components/storefront/message-page').then((m) => m.StorefrontMessagePage)),
  'brand-page': lazy(() => import('@app/components/storefront/brand-page').then((m) => m.StorefrontBrandPage)),
  legal: lazy(() => import('@app/components/storefront/legal').then((m) => m.StorefrontLegal)),
  info: lazy(() => import('@app/components/storefront/info').then((m) => m.StorefrontInfo)),
  'custom-page': lazy(() => import('@app/components/storefront/custom-page').then((m) => m.StorefrontCustomPage)),
  error: lazy(() => import('@app/components/error-screen').then((m) => m.ErrorScreen)),
  login: lazy(() => import('@app/components/storefront/auth/login').then((m) => m.StorefrontAuthLogin)),
  'login-code': lazy(() => import('@app/components/storefront/auth/login-code').then((m) => m.StorefrontAuthLoginCode)),
  'login-code-confirm': lazy(() =>
    import('@app/components/storefront/auth/login-code-confirm').then((m) => m.StorefrontAuthLoginCodeConfirm),
  ),
  signup: lazy(() => import('@app/components/storefront/auth/signup').then((m) => m.StorefrontAuthSignup)),
  'signup-passkey': lazy(() =>
    import('@app/components/storefront/auth/signup-passkey').then((m) => m.StorefrontAuthSignupPasskey),
  ),
  'signup-passkey-create': lazy(() =>
    import('@app/components/storefront/auth/signup-passkey-create').then((m) => m.StorefrontAuthSignupPasskeyCreate),
  ),
  'password-reset': lazy(() =>
    import('@app/components/storefront/auth/password-reset').then((m) => m.StorefrontAuthPasswordReset),
  ),
  'password-reset-key': lazy(() =>
    import('@app/components/storefront/auth/password-reset-key').then((m) => m.StorefrontAuthPasswordResetKey),
  ),
  'verify-email': lazy(() =>
    import('@app/components/storefront/auth/verify-email').then((m) => m.StorefrontAuthVerifyEmail),
  ),
  'provider-callback': lazy(() =>
    import('@app/components/storefront/auth/provider-callback').then((m) => m.StorefrontAuthProviderCallback),
  ),
  'provider-signup': lazy(() =>
    import('@app/components/storefront/auth/provider-signup').then((m) => m.StorefrontAuthProviderSignup),
  ),
  '2fa-authenticate-totp': lazy(() =>
    import('@app/components/storefront/auth/two-factor-totp').then((m) => m.StorefrontAuthTwoFactorTotp),
  ),
  '2fa-authenticate-webauthn': lazy(() =>
    import('@app/components/storefront/auth/two-factor-webauthn').then((m) => m.StorefrontAuthTwoFactorWebauthn),
  ),
  '2fa-authenticate-recovery-codes': lazy(() =>
    import('@app/components/storefront/auth/two-factor-recovery-codes').then(
      (m) => m.StorefrontAuthTwoFactorRecoveryCodes,
    ),
  ),
  'newsletter-confirm': lazy(() =>
    import('@app/components/storefront/newsletter-confirm').then((m) => m.StorefrontNewsletterConfirm),
  ),
  'product-alert-confirm': lazy(() =>
    import('@app/components/storefront/product-alert-confirm').then((m) => m.StorefrontProductAlertConfirm),
  ),
  'email-unsubscribe': lazy(() =>
    import('@app/components/storefront/email-unsubscribe').then((m) => m.StorefrontEmailUnsubscribe),
  ),
  account: lazy(() => import('@app/components/storefront/account/overview').then((m) => m.StorefrontAccountOverview)),
  'account-2fa': securityPage,
  'account-2fa-recovery-codes-generate': lazy(() =>
    import('@app/components/storefront/account/two-factor-recovery-codes-generate').then(
      (m) => m.StorefrontAccountTwoFactorRecoveryCodesGenerate,
    ),
  ),
  'account-2fa-recovery-codes': lazy(() =>
    import('@app/components/storefront/account/two-factor-recovery-codes').then(
      (m) => m.StorefrontAccountTwoFactorRecoveryCodes,
    ),
  ),
  'account-2fa-totp-activate': lazy(() =>
    import('@app/components/storefront/account/two-factor-totp-activate').then(
      (m) => m.StorefrontAccountTwoFactorTotpActivate,
    ),
  ),
  'account-2fa-totp-deactivate': lazy(() =>
    import('@app/components/storefront/account/two-factor-totp-deactivate').then(
      (m) => m.StorefrontAccountTwoFactorTotpDeactivate,
    ),
  ),
  'account-2fa-webauthn-add': lazy(() =>
    import('@app/components/storefront/account/two-factor-webauthn-add').then(
      (m) => m.StorefrontAccountTwoFactorWebauthnAdd,
    ),
  ),
  'account-2fa-webauthn': securityPage,
  'account-addresses-id-edit': lazy(() =>
    import('@app/components/storefront/account/address-edit').then((m) => m.StorefrontAccountAddressEdit),
  ),
  'account-addresses': lazy(() =>
    import('@app/components/storefront/account/addresses').then((m) => m.StorefrontAccountAddresses),
  ),
  'account-addresses-new': lazy(() =>
    import('@app/components/storefront/account/address-new').then((m) => m.StorefrontAccountAddressNew),
  ),
  'account-business': lazy(() =>
    import('@app/components/storefront/account/business').then((m) => m.StorefrontAccountBusiness),
  ),
  'account-email': securityPage,
  'account-favourites-posts': lazy(() =>
    import('@app/components/storefront/account/favourite-posts').then((m) => m.StorefrontAccountFavouritePosts),
  ),
  'account-favourites-products': lazy(() =>
    import('@app/components/storefront/account/favourite-products').then((m) => m.StorefrontAccountFavouriteProducts),
  ),
  'account-gift-cards': lazy(() =>
    import('@app/components/storefront/account/gift-cards').then((m) => m.StorefrontAccountGiftCards),
  ),
  'account-loyalty': lazy(() =>
    import('@app/components/storefront/account/loyalty').then((m) => m.StorefrontAccountLoyalty),
  ),
  'account-notifications': lazy(() =>
    import('@app/components/storefront/account/notifications').then((m) => m.StorefrontAccountNotifications),
  ),
  'account-orders-id': lazy(() =>
    import('@app/components/storefront/account/order-detail').then((m) => m.StorefrontAccountOrderDetail),
  ),
  'account-orders': lazy(() =>
    import('@app/components/storefront/account/orders').then((m) => m.StorefrontAccountOrders),
  ),
  'account-password-change': lazy(() =>
    import('@app/components/storefront/account/password-change').then((m) => m.StorefrontAccountPasswordChange),
  ),
  'account-providers': securityPage,
  'account-reviews': lazy(() =>
    import('@app/components/storefront/account/reviews').then((m) => m.StorefrontAccountReviews),
  ),
  'account-security': securityPage,
  'account-sessions': securityPage,
  'account-settings': lazy(() =>
    import('@app/components/storefront/account/settings').then((m) => m.StorefrontAccountSettings),
  ),
  'account-settings-privacy': lazy(() =>
    import('@app/components/storefront/account/privacy').then((m) => m.StorefrontAccountPrivacy),
  ),
  'account-subscriptions': lazy(() =>
    import('@app/components/storefront/account/subscriptions').then((m) => m.StorefrontAccountSubscriptions),
  ),
  reauthenticate: lazy(() =>
    import('@app/components/storefront/auth/reauthenticate').then((m) => m.StorefrontAuthReauthenticate),
  ),
  'reauthenticate-code': lazy(() =>
    import('@app/components/storefront/auth/reauthenticate-by-code').then((m) => m.StorefrontAuthReauthenticateByCode),
  ),
  'reauthenticate-code-confirm': lazy(() =>
    import('@app/components/storefront/auth/reauthenticate-by-code-confirm').then(
      (m) => m.StorefrontAuthReauthenticateByCodeConfirm,
    ),
  ),
  '2fa-reauthenticate-totp': lazy(() =>
    import('@app/components/storefront/auth/two-factor-reauthenticate-totp').then(
      (m) => m.StorefrontAuthTwoFactorReauthenticateTotp,
    ),
  ),
  '2fa-reauthenticate-webauthn': lazy(() =>
    import('@app/components/storefront/auth/two-factor-reauthenticate-webauthn').then(
      (m) => m.StorefrontAuthTwoFactorReauthenticateWebauthn,
    ),
  ),
  '2fa-reauthenticate-recovery-codes': lazy(() =>
    import('@app/components/storefront/auth/two-factor-reauthenticate-recovery-codes').then(
      (m) => m.StorefrontAuthTwoFactorReauthenticateRecoveryCodes,
    ),
  ),
};

/**
 * Tenant variants, keyed `<kind>:<key>@<schema>`. A tenant listed here
 * downloads its own chunk and never the default's; a tenant absent from
 * it never downloads a variant.
 *
 * «Εκ φύσεως Φυτειάς» ships its own header and footer: a co-operative
 * with no online shop and a paper-and-ink design of its own — see
 * `app/components/chrome/variants/ekfyseosfyteias/`.
 * Its blog is presented as «Δράσεις» (activities), index and post, under
 * `app/components/variants/ekfyseosfyteias/`.
 */
const variants: Record<string, Type<unknown>> = {
  'chrome:navbar@ekfyseosfyteias': lazy(() =>
    import('@app/components/chrome/variants/ekfyseosfyteias/navbar').then((m) => m.ChromeVariantsEkfyseosfyteiasNavbar),
  ),
  'chrome:footer@ekfyseosfyteias': lazy(() =>
    import('@app/components/chrome/variants/ekfyseosfyteias/footer').then((m) => m.ChromeVariantsEkfyseosfyteiasFooter),
  ),
  'page:blog@ekfyseosfyteias': lazy(() =>
    import('@app/components/variants/ekfyseosfyteias/storefront/blog-index').then(
      (m) => m.VariantsEkfyseosfyteiasStorefrontBlogIndex,
    ),
  ),
  'page:blog-post@ekfyseosfyteias': lazy(() =>
    import('@app/components/variants/ekfyseosfyteias/storefront/blog-post').then(
      (m) => m.VariantsEkfyseosfyteiasStorefrontBlogPost,
    ),
  ),

  // webside: the first store with its own design, its templates under
  // app/components/variants/webside/ (its look changes only on purpose).
  // Every page body and every piece of chrome — a key missing here
  // would hand webside the redesign (tests/unit/app/utils/variant-registry.spec.ts).
  'chrome:navbar@webside': lazy(() =>
    import('@app/components/variants/webside/chrome/navbar').then((m) => m.WebsideChromeNavbar),
  ),
  'chrome:footer@webside': lazy(() =>
    import('@app/components/variants/webside/chrome/footer').then((m) => m.WebsideChromeFooter),
  ),
  'chrome:mobile_nav@webside': lazy(() =>
    import('@app/components/variants/webside/mobile-bottom-nav').then((m) => m.WebsideMobileBottomNav),
  ),
  'chrome:checkout_header@webside': lazy(() =>
    import('@app/components/variants/webside/chrome/checkout-header').then((m) => m.WebsideChromeCheckoutHeader),
  ),
  'chrome:checkout_frame@webside': lazy(() =>
    import('@app/components/variants/webside/chrome/checkout-frame').then((m) => m.WebsideChromeCheckoutFrame),
  ),
  'chrome:account_shell@webside': lazy(() =>
    import('@app/components/variants/webside/chrome/account-shell').then((m) => m.WebsideChromeAccountShell),
  ),
  'chrome:auth_frame@webside': lazy(() =>
    import('@app/components/variants/webside/chrome/auth-frame').then((m) => m.WebsideChromeAuthFrame),
  ),
  // Likewise the shopping assistant: the shared `Chat/*` widget.
  'chrome:assistant@webside': lazy(() => import('@app/components/chat/widget').then((m) => m.ChatWidget)),
  'chrome:page_frame@webside': lazy(() =>
    import('@app/components/variants/webside/page/frame').then((m) => m.WebsidePageFrame),
  ),
  'page:home@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/home').then((m) => m.WebsideStorefrontHome),
  ),
  'page:products@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/products-index').then((m) => m.WebsideStorefrontProductsIndex),
  ),
  'page:product@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/product-detail').then((m) => m.ProductPage),
  ),
  'page:products-category@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/products-category').then(
      (m) => m.WebsideStorefrontProductsCategory,
    ),
  ),
  'page:search@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/search-page').then((m) => m.WebsideStorefrontSearchPage),
  ),
  'page:blog@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/blog-index').then((m) => m.WebsideStorefrontBlogIndex),
  ),
  'page:blog-post@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/blog-post').then((m) => m.WebsideStorefrontBlogPost),
  ),
  'page:blog-category@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/blog-category').then((m) => m.WebsideStorefrontBlogCategory),
  ),
  'page:blog-author@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/blog-author').then((m) => m.WebsideStorefrontBlogAuthor),
  ),
  'page:blog-categories@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/blog-categories').then(
      (m) => m.WebsideStorefrontBlogCategories,
    ),
  ),
  'page:offers@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/offers').then((m) => m.WebsideStorefrontOffers),
  ),
  'page:gift-cards@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/gift-cards').then((m) => m.WebsideStorefrontGiftCards),
  ),
  'page:gift-cards-success@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/gift-cards-success').then(
      (m) => m.WebsideStorefrontGiftCardsSuccess,
    ),
  ),
  'page:loyalty-program@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/loyalty-program').then(
      (m) => m.WebsideStorefrontLoyaltyProgram,
    ),
  ),
  'page:cart@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/cart').then((m) => m.WebsideStorefrontCart),
  ),
  'page:checkout@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/checkout').then((m) => m.WebsideStorefrontCheckout),
  ),
  'page:checkout-success@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/checkout-success').then(
      (m) => m.WebsideStorefrontCheckoutSuccess,
    ),
  ),
  'page:legal@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/legal').then((m) => m.WebsideStorefrontLegal),
  ),
  'page:info@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/info').then((m) => m.WebsideStorefrontInfo),
  ),
  'page:custom-page@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/custom-page').then((m) => m.WebsideStorefrontCustomPage),
  ),
  'page:error@webside': lazy(() =>
    import('@app/components/variants/webside/error-screen').then((m) => m.WebsideErrorScreen),
  ),
  'page:login@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/login').then((m) => m.WebsideStorefrontAuthLogin),
  ),
  'page:login-code@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/login-code').then((m) => m.WebsideStorefrontAuthLoginCode),
  ),
  'page:login-code-confirm@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/login-code-confirm').then(
      (m) => m.WebsideStorefrontAuthLoginCodeConfirm,
    ),
  ),
  'page:signup@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/signup').then((m) => m.WebsideStorefrontAuthSignup),
  ),
  'page:signup-passkey@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/signup-passkey').then(
      (m) => m.WebsideStorefrontAuthSignupPasskey,
    ),
  ),
  'page:signup-passkey-create@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/signup-passkey-create').then(
      (m) => m.WebsideStorefrontAuthSignupPasskeyCreate,
    ),
  ),
  'page:password-reset@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/password-reset').then(
      (m) => m.WebsideStorefrontAuthPasswordReset,
    ),
  ),
  'page:password-reset-key@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/password-reset-key').then(
      (m) => m.WebsideStorefrontAuthPasswordResetKey,
    ),
  ),
  'page:verify-email@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/verify-email').then(
      (m) => m.WebsideStorefrontAuthVerifyEmail,
    ),
  ),
  'page:provider-callback@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/provider-callback').then(
      (m) => m.WebsideStorefrontAuthProviderCallback,
    ),
  ),
  'page:provider-signup@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/provider-signup').then(
      (m) => m.WebsideStorefrontAuthProviderSignup,
    ),
  ),
  'page:2fa-authenticate-totp@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/two-factor-totp').then(
      (m) => m.WebsideStorefrontAuthTwoFactorTotp,
    ),
  ),
  'page:2fa-authenticate-webauthn@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/two-factor-webauthn').then(
      (m) => m.WebsideStorefrontAuthTwoFactorWebauthn,
    ),
  ),
  'page:2fa-authenticate-recovery-codes@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/two-factor-recovery-codes').then(
      (m) => m.WebsideStorefrontAuthTwoFactorRecoveryCodes,
    ),
  ),
  // The account area, the re-auth pages and the newsletter and product alert confirmations
  // joined webside's design later than the rest, from the defaults webside rendered
  // then. Where a default had already drifted from its first webside copy,
  // the version webside showed in these pages is kept apart under
  // `variants/webside/AccountArea/`.
  'page:newsletter-confirm@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/newsletter-confirm').then(
      (m) => m.WebsideStorefrontNewsletterConfirm,
    ),
  ),
  'page:product-alert-confirm@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/product-alert-confirm').then(
      (m) => m.WebsideStorefrontProductAlertConfirm,
    ),
  ),
  'page:email-unsubscribe@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/email-unsubscribe').then(
      (m) => m.WebsideStorefrontEmailUnsubscribe,
    ),
  ),
  'page:account@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/overview').then(
      (m) => m.WebsideStorefrontAccountOverview,
    ),
  ),
  'page:account-2fa@webside': websideSecurityPage,
  'page:account-2fa-recovery-codes-generate@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/two-factor-recovery-codes-generate').then(
      (m) => m.WebsideStorefrontAccountTwoFactorRecoveryCodesGenerate,
    ),
  ),
  'page:account-2fa-recovery-codes@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/two-factor-recovery-codes').then(
      (m) => m.WebsideStorefrontAccountTwoFactorRecoveryCodes,
    ),
  ),
  'page:account-2fa-totp-activate@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/two-factor-totp-activate').then(
      (m) => m.WebsideStorefrontAccountTwoFactorTotpActivate,
    ),
  ),
  'page:account-2fa-totp-deactivate@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/two-factor-totp-deactivate').then(
      (m) => m.WebsideStorefrontAccountTwoFactorTotpDeactivate,
    ),
  ),
  'page:account-2fa-webauthn-add@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/two-factor-webauthn-add').then(
      (m) => m.WebsideStorefrontAccountTwoFactorWebauthnAdd,
    ),
  ),
  'page:account-2fa-webauthn@webside': websideSecurityPage,
  'page:account-addresses-id-edit@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/address-edit').then(
      (m) => m.WebsideStorefrontAccountAddressEdit,
    ),
  ),
  'page:account-addresses@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/addresses').then(
      (m) => m.WebsideStorefrontAccountAddresses,
    ),
  ),
  'page:account-addresses-new@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/address-new').then(
      (m) => m.WebsideStorefrontAccountAddressNew,
    ),
  ),
  'page:account-business@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/business').then(
      (m) => m.WebsideStorefrontAccountBusiness,
    ),
  ),
  'page:account-email@webside': websideSecurityPage,
  'page:account-favourites-posts@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/favourite-posts').then(
      (m) => m.WebsideStorefrontAccountFavouritePosts,
    ),
  ),
  'page:account-favourites-products@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/favourite-products').then(
      (m) => m.WebsideStorefrontAccountFavouriteProducts,
    ),
  ),
  'page:account-gift-cards@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/gift-cards').then(
      (m) => m.WebsideStorefrontAccountGiftCards,
    ),
  ),
  'page:account-loyalty@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/loyalty').then(
      (m) => m.WebsideStorefrontAccountLoyalty,
    ),
  ),
  'page:account-notifications@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/notifications').then(
      (m) => m.WebsideStorefrontAccountNotifications,
    ),
  ),
  'page:account-orders-id@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/order-detail').then(
      (m) => m.WebsideStorefrontAccountOrderDetail,
    ),
  ),
  'page:account-orders@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/orders').then((m) => m.WebsideStorefrontAccountOrders),
  ),
  'page:account-password-change@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/password-change').then(
      (m) => m.WebsideStorefrontAccountPasswordChange,
    ),
  ),
  'page:account-providers@webside': websideSecurityPage,
  'page:account-security@webside': websideSecurityPage,
  // The reviews UI is one implementation for every store: this entry is
  // only webside's page frame around the platform's own body.
  'page:account-reviews@webside': lazy(() =>
    import('@app/components/variants/webside/account-area/page/reviews').then((m) => m.WebsideAccountAreaPageReviews),
  ),
  'page:account-sessions@webside': websideSecurityPage,
  'page:account-settings@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/settings').then(
      (m) => m.WebsideStorefrontAccountSettings,
    ),
  ),
  'page:account-settings-privacy@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/privacy').then(
      (m) => m.WebsideStorefrontAccountPrivacy,
    ),
  ),
  'page:account-subscriptions@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/account/subscriptions').then(
      (m) => m.WebsideStorefrontAccountSubscriptions,
    ),
  ),
  'page:reauthenticate@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/reauthenticate').then(
      (m) => m.WebsideStorefrontAuthReauthenticate,
    ),
  ),
  'page:reauthenticate-code@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/reauthenticate-by-code').then(
      (m) => m.WebsideStorefrontAuthReauthenticateByCode,
    ),
  ),
  'page:reauthenticate-code-confirm@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/reauthenticate-by-code-confirm').then(
      (m) => m.WebsideStorefrontAuthReauthenticateByCodeConfirm,
    ),
  ),
  'page:2fa-reauthenticate-totp@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/two-factor-reauthenticate-totp').then(
      (m) => m.WebsideStorefrontAuthTwoFactorReauthenticateTotp,
    ),
  ),
  'page:2fa-reauthenticate-webauthn@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/two-factor-reauthenticate-webauthn').then(
      (m) => m.WebsideStorefrontAuthTwoFactorReauthenticateWebauthn,
    ),
  ),
  'page:2fa-reauthenticate-recovery-codes@webside': lazy(() =>
    import('@app/components/variants/webside/storefront/auth/two-factor-reauthenticate-recovery-codes').then(
      (m) => m.WebsideStorefrontAuthTwoFactorReauthenticateRecoveryCodes,
    ),
  ),
};

/**
 * Optional chrome, keyed `<key>@<schema>`. `components/chrome/skip-link.ts`, which every
 * layout and the shared error page open with, draws it, so every page —
 * checkout and sign-in included — has it in the designs that offer it,
 * while other designs download nothing for it.
 */
const optionalChrome: Record<string, Type<unknown>> = {
  'accessibility_toolbar@ekfyseosfyteias': lazy(() =>
    import('@app/components/chrome/accessibility-toolbar').then((m) => m.ChromeAccessibilityToolbar),
  ),
};

/**
 * PARTS: the pieces of a SHARED component that a design draws its own way.
 *
 * A shared section (the `hero_showcase` product card, `components/product/spotlight.ts`)
 * is the same in every design, but the controls a shopper buys with are the
 * store's own: webside's add-to-cart button and restock alert behave
 * differently from the platform's. A part names such a control, and each
 * design registers the component it draws it with, plus how that
 * component's props are spelt from what the shared component knows
 * (`DesignPartInput`): the two designs' restock alerts take different props,
 * and an attribute one does not declare would fall through onto its root.
 * A design with no entry gets the platform's part.
 *
 * `search_field` is the store's search field inside a shared section (the
 * hero's, the search band's): each design's own field and the palette it
 * opens, so a page has one search whichever field a shopper uses, the
 * header's included.
 *
 * `sign_in` is the design's sign-in over the page (`v-model` opens it), for a
 * shared section's button that needs an account.
 */
/** What a shared component knows when it asks for a product's part. */
export interface DesignPartInput {
  product: ProductCard;
  /** The product's name in the page's language. */
  name: string;
  /** The add-to-cart button's visible label ("Add to cart"). */
  addToCartLabel: string;
  /** The add-to-cart button's accessible name, which contains the label (WCAG 2.5.3: "Add to cart: «name»"). */
  addToCartName: string;
  /** The button's icon before its label rather than after, where the design's control can (a bold card). */
  leadingIcon?: boolean;
}

/** What a shared section knows when it asks for the store's search field. */
export interface SearchFieldPartInput {
  /** The field's own wording, a section's setting, in place of the design's. */
  placeholder?: string;
  /** `lg`: a hero's field (`Search/Input` says what it draws). */
  size?: 'md' | 'lg';
}

/** What a band of products knows when it asks for one product's card. */
export interface ProductCardPartInput {
  product: ProductCard;
  showAddToCart: boolean;
}

/** What a band of products knows when it asks for its grid of them. */
export interface ProductGridPartInput {
  items: readonly ProductCard[];
  showAddToCart: boolean;
  /** How many products a phone shows: `phoneHidden(phoneLimit, index)` marks the rest. */
  phoneLimit?: number;
  /** The categories the grid's last tile lists (`components/page-section/products-category-tile.ts`); none, no tile. */
  categories: readonly ProductCategory[];
  tile: CategoryTileTexts;
}

/** What the recently viewed section knows when it asks for its rail. */
export interface RecentlyViewedPartInput {
  /** The store's own heading for the section. */
  heading?: string;
  /** That heading, else the section's own wording. */
  label: string;
}

/** What a band of blog posts knows when it asks for its list of them. */
export interface BlogPostListPartInput {
  posts: BlogPost[];
  categoryName: (id: number) => string | undefined;
  /** More posts are added below, so every one must be in sight. */
  stacked?: boolean;
}

/** What each part is asked with. */
interface DesignPartInputs {
  product_card: ProductCardPartInput;
  product_grid: ProductGridPartInput;
  recently_viewed: RecentlyViewedPartInput;
  blog_category_slider: { categories: BlogCategory[] };
  blog_post_list: BlogPostListPartInput;
  picture_carousel: HeroSlidesInput;
  product_add_to_cart: DesignPartInput;
  product_restock_alert: DesignPartInput;
  language_switcher: Record<never, never>;
  search_field: SearchFieldPartInput;
  sign_in: Record<never, never>;
}

export type DesignPartKey = keyof DesignPartInputs;

export interface DesignPart<K extends DesignPartKey = DesignPartKey> {
  component: Type<unknown>;
  /** The props this design's component takes for what the shared component knows. */
  props: (input: DesignPartInputs[K]) => Record<string, unknown>;
}

type DesignParts = { [K in DesignPartKey]: DesignPart<K> };

/** `part:<key>@<schema>`: a design's own component for a part. */
type PartVariants = { [K in DesignPartKey as `part:${K}@${string}`]?: DesignPart<K> };

const partDefaults: DesignParts = {
  product_add_to_cart: {
    component: lazy(() => import('@app/components/button/product/add-to-cart').then((m) => m.ButtonProductAddToCart)),
    props: ({ product, addToCartLabel, addToCartName }) => ({ product, text: addToCartName, label: addToCartLabel }),
  },
  product_restock_alert: {
    component: lazy(() => import('@app/components/product/restock-alert').then((m) => m.ProductRestockAlert)),
    props: ({ product, name }) => ({ productId: product.id, productName: name, productImage: product.mainImagePath }),
  },
  language_switcher: {
    component: lazy(() => import('@app/components/language/switcher').then((m) => m.LanguageSwitcher)),
    props: () => ({}),
  },
  search_field: {
    component: lazy(() => import('@app/components/search/input').then((m) => m.SearchInput)),
    props: ({ placeholder, size }) => ({ placeholder, size }),
  },
  sign_in: {
    component: lazy(() => import('@app/components/account/login/form-modal').then((m) => m.AccountLoginFormModal)),
    props: () => ({}),
  },
  // A slide is no list, so the card's root is not an `<li>`.
  product_card: {
    component: lazy(() => import('@app/components/product/card').then((m) => m.ProductCard)),
    props: ({ product, showAddToCart }) => ({ as: 'div', product, showAddToCartButton: showAddToCart }),
  },
  product_grid: {
    component: lazy(() => import('@app/components/products/band-grid').then((m) => m.ProductsBandGrid)),
    props: (input) => ({ ...input }),
  },
  recently_viewed: {
    component: lazy(() =>
      import('@app/components/product/recently-viewed-band').then((m) => m.ProductRecentlyViewedBand),
    ),
    props: ({ label }) => ({ heading: label }),
  },
  blog_category_slider: {
    component: lazy(() => import('@app/components/blog/categories/slider').then((m) => m.BlogCategoriesSlider)),
    props: ({ categories }) => ({ categories }),
  },
  blog_post_list: {
    component: lazy(() => import('@app/components/blog/rail').then((m) => m.BlogRail)),
    props: ({ posts, categoryName, stacked }) => ({ posts, categoryName, stacked }),
  },
  picture_carousel: {
    component: lazy(() => import('@app/components/page-section/hero-carousel').then((m) => m.PageSectionHeroCarousel)),
    props: (input) => ({ ...input }),
  },
};

/** A design's own parts, keyed `part:<key>@<schema>`. */
const partVariants: PartVariants = {
  // webside's button names itself by its visible text.
  'part:product_add_to_cart@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/button/product/add-to-cart').then(
        (m) => m.WebsideButtonProductAddToCart,
      ),
    ),
    props: ({ product, addToCartLabel, leadingIcon }) => ({ product, text: addToCartLabel, leadingIcon }),
  },
  'part:product_restock_alert@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/product/notify-me').then((m) => m.WebsideProductNotifyMe),
    ),
    props: ({ product }) => ({ productId: product.id, kind: 'restock' }),
  },
  // webside's own field and the palette it opens, the header's: one search on the page.
  'part:search_field@webside': {
    component: lazy(() => import('@app/components/variants/webside/search/input').then((m) => m.WebsideSearchInput)),
    props: ({ placeholder, size }) => ({ placeholder, size }),
  },
  'part:language_switcher@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/language/switcher').then((m) => m.WebsideLanguageSwitcher),
    ),
    props: () => ({}),
  },
  'part:language_switcher@ekfyseosfyteias': {
    component: lazy(() =>
      import('@app/components/chrome/variants/ekfyseosfyteias/language-switch').then(
        (m) => m.ChromeVariantsEkfyseosfyteiasLanguageSwitch,
      ),
    ),
    props: () => ({}),
  },
  'part:sign_in@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/account/login/form-modal').then((m) => m.WebsideAccountLoginFormModal),
    ),
    props: () => ({}),
  },
  // webside's own cards, in the shared sections.
  'part:product_card@webside': {
    component: lazy(() => import('@app/components/variants/webside/product/card').then((m) => m.WebsideProductCard)),
    props: ({ product, showAddToCart }) => ({ as: 'div', product, showAddToCartButton: showAddToCart }),
  },
  'part:product_grid@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/product/band-grid').then((m) => m.WebsideProductBandGrid),
    ),
    props: (input) => ({ ...input }),
  },
  // Its rail has a heading of its own, worded for this design.
  'part:recently_viewed@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/product/recently-viewed').then((m) => m.WebsideProductRecentlyViewed),
    ),
    props: ({ heading }) => ({ heading, class: 'w-full md:p-0!' }),
  },
  'part:blog_category_slider@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/blog/categories/slider').then((m) => m.WebsideBlogCategoriesSlider),
    ),
    props: ({ categories }) => ({ categories }),
  },
  'part:blog_post_list@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/blog/post/band-grid').then((m) => m.WebsideBlogPostBandGrid),
    ),
    props: ({ posts }) => ({ posts }),
  },
  'part:picture_carousel@webside': {
    component: lazy(() =>
      import('@app/components/variants/webside/picture-carousel').then((m) => m.WebsidePictureCarousel),
    ),
    props: (input) => ({ ...input }),
  },
};

/**
 * Layouts chosen by the tenant's design rather than by the page.
 *
 * A page's route fixes its layout (`pages/page-table.ts`), so a
 * page cannot ask for a different one per store. Instead the page names
 * a KIND of page and `middleware/design-layout.ts` resolves it
 * per request: the sign-in pages are drawn in the `auth-split` layout in
 * the Volt design, and keep the layout their route names on a store
 * with its own design.
 */
export type LayoutKind = 'auth';

const designLayouts = {
  auth: 'auth-split',
} as const satisfies Record<LayoutKind, string>;

/** The layout for `kind` in the tenant's design, or `null` to keep the page's own. */
export function resolveLayout(
  kind: LayoutKind,
  tenantSchema?: string | null,
): (typeof designLayouts)[LayoutKind] | null {
  return resolveDesign(tenantSchema) ? designLayouts[kind] : null;
}

/** The tenant's chrome for `key`, or the platform's. Always a component. */
export function resolveChrome(key: ChromeKey, tenantSchema?: string | null): Type<unknown> {
  return (tenantSchema && variants[`chrome:${key}@${tenantSchema}`]) || chromeDefaults[key];
}

/** The tenant's optional chrome for `key`, or `null` when the design does not offer it. */
export function resolveOptionalChrome(key: OptionalChromeKey, tenantSchema?: string | null): Type<unknown> | null {
  return (tenantSchema && optionalChrome[`${key}@${tenantSchema}`]) || null;
}

/** The tenant's page body for `key`, or the platform's. Always a component. */
export function resolvePage(key: PageKey, tenantSchema?: string | null): Type<unknown> {
  return (tenantSchema && variants[`page:${key}@${tenantSchema}`]) || pageDefaults[key];
}

/** The tenant's design part for `key`, or the platform's. */
export function resolvePart<K extends DesignPartKey>(key: K, tenantSchema?: string | null): DesignPart<K>;
export function resolvePart(key: DesignPartKey, tenantSchema?: string | null): DesignParts[DesignPartKey] {
  return (tenantSchema ? partVariants[`part:${key}@${tenantSchema}`] : undefined) ?? partDefaults[key];
}
