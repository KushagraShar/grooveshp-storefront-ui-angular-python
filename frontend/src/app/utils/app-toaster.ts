/**
 * Where the store's messages come up and how long they stay: on every page (`app.ts`), and on a store's page for an
 * address that is not there (`components/error-screen.ts`).
 */
export const APP_TOASTER = { position: 'top-right', duration: 5000 } as const;
