import type { ComponentLoader } from '@core/lazy-component';

/** The layouts a page can name (`meta.layout`), each with its script. */
export const LAYOUTS: Record<string, ComponentLoader> = {
  'default': () => import('./default').then(layout => layout.DefaultLayout),
  'auth': () => import('./auth').then(layout => layout.AuthLayout),
  'auth-split': () => import('./auth-split').then(layout => layout.AuthSplitLayout),
  'builder': () => import('./builder').then(layout => layout.BuilderLayout),
  'checkout': () => import('./checkout').then(layout => layout.CheckoutLayout),
};
