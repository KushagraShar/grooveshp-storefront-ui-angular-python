import { Component, computed } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { UiEmpty } from '@ui/empty/empty';
import { BUILDER_ADMIN_ENTRY_PATH } from '@shared/constants/builder-session';
import { useBuilderSession } from '@app/composables/use-builder-session';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { BuilderEditor } from './editor';
import { MESSAGES } from './shell.i18n';

@Component({
  selector: 'app-builder-shell',
  imports: [BuilderEditor, UiEmpty],
  host: { 'data-host': '' },
  templateUrl: './shell.html',
})
export class BuilderShell {
  protected readonly i18n = useStoreI18n('components/Builder/Shell', MESSAGES);
  protected readonly builderSession = useBuilderSession();
  private readonly tenantStore = useTenantStore();

  /**
   * Signing in again goes through the store admin, on the store's own API host,
   * which hands back a fresh ticket. Every store has that host (Django derives
   * it from the store's domain); a config without one offers no sign-in rather
   * than a link that cannot work: the platform's admin has no storefront.
   */
  protected readonly signInUrl = computed(() => `https://${this.tenantStore.apiDomain()}${BUILDER_ADMIN_ENTRY_PATH}`);

  protected readonly canSignIn = computed(
    () =>
      this.tenantStore.apiDomain() !== '' &&
      (this.builderSession.status() === 'signedOut' || this.builderSession.status() === 'invalidTicket'),
  );

  constructor() {
    onMounted(this.builderSession.open);
  }
}
