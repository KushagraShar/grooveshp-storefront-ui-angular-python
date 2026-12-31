/** The addresses whose pages are compared, on the sample store of `tools/mock-django`. */
export const PUBLIC = [
  '/', '/products', '/products?page=2&ordering=price', '/products/category/1/charging', '/products/8/aurora-one', '/search', '/search?query=aurora',
  '/blog', '/blog/categories', '/blog/category/1/guides', '/blog/post/1/how-many-watts', '/blog/author/1', '/cart', '/checkout', '/offers', '/gift-cards',
  '/loyalty-program', '/account/login', '/account/login/code', '/account/signup', '/account/signup/passkey', '/account/password/reset', '/contact',
  '/feedback', '/withdrawal', '/terms-of-use', '/privacy-policy', '/cookies-policy', '/return-policy', '/info/charging-guide', '/about', '/vision',
  '/our-story', '/all-sections', '/all-elements', '/alerts/confirm/demo-alert', '/newsletter/confirm/demo-newsletter',
  '/email/unsubscribe/demo-unsubscribe', '/no-such-page',
  '/products/999/none', '/account', '/account/orders',
];

/** Those of a signed-in shopper. */
export const ACCOUNT = [
  '', '/orders', '/orders/1001', '/orders/1002', '/addresses', '/addresses/new', '/addresses/1/edit', '/favourites/products', '/favourites/posts',
  '/reviews', '/notifications', '/loyalty', '/gift-cards', '/business', '/subscriptions', '/settings', '/settings/privacy', '/security', '/email',
  '/password/change', '/providers', '/sessions', '/2fa', '/2fa/totp/activate', '/2fa/totp/deactivate', '/2fa/recovery-codes',
  '/2fa/recovery-codes/generate', '/2fa/webauthn', '/2fa/webauthn/add',
].map(path => `/account${path}`);

/** The store of each design, by its host. */
export const STORES = { volt: 'localhost', webside: 'webside.localhost', ekfyseosfyteias: 'ekf.localhost' };
/** One more, to see how a shop that tracks its visitors asks them first. */
export const CONSENT_STORE = 'consent.localhost';

export const DEMO_SHOPPER = { email: 'demo@example.com', password: 'demo12345' };
