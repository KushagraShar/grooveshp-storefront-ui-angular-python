/**
 * The name a store's site goes by: its store name, else its tenant name.
 * The store's site config carries it (`app/core/runtime-config.ts`), and
 * what needs it reads it here.
 */
export function storeSiteName(tenant: { storeName: string; name: string }): string {
  return tenant.storeName || tenant.name;
}
