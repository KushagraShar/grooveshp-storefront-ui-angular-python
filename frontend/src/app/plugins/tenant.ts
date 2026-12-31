import { definePlugin } from '@core/app-context';
import { isServer } from '@core/platform';
import { useRequestEvent } from '@core/request';
import { useRuntimeConfig } from '@core/runtime-config';
import { useTenantStore } from '@app/stores/tenant';

export default definePlugin({
  name: 'tenant',
  enforce: 'pre',
  async setup() {
    if (isServer) {
      const { config, primaryDomain } = useTenantStore();
      config.set(useRequestEvent()?.context?.tenant ?? null);

      // The i18n base URL (canonical and hreflang addresses, `useLocaleHead`) is
      // the platform's in the configuration, so it is set to the tenant's https
      // primary domain. The configuration is each request's own and reaches the
      // browser with the page, so this fixes the server render and the browser in
      // one place.
      if (primaryDomain()) {
        const i18nConfig = (
          useRuntimeConfig().public as {
            i18n?: { baseUrl?: string };
          }
        ).i18n;
        if (i18nConfig) {
          i18nConfig.baseUrl = `https://${primaryDomain()}`;
        }
      }
    }
  },
});
