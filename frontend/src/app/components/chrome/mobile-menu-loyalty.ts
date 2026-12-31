import { Component, computed } from '@angular/core';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './mobile-menu-loyalty.i18n';

/**
 * "Silver · 2.340 points" under the shopper's name in the phone menu.
 *
 * Its own component so the summary is requested only on a loyalty
 * store: the parent renders it behind both loyalty gates.
 */
@Component({
  selector: 'app-chrome-mobile-menu-loyalty',
  host: { 'data-host': '' },
  template: `
    @if (values.data()) {
      <span class="truncate text-xs text-muted">
        @if (tierName()) {
          {{ tierName()! }} ·
        }
        {{ i18n.t('points', { count: i18n.n(values.data()!.pointsBalance) }, values.data()!.pointsBalance) }}</span
      >
    }
  `,
})
export class ChromeMobileMenuLoyalty {
  protected readonly i18n = useStoreI18n('components/Chrome/MobileMenuLoyalty', MESSAGES);
  protected readonly values = useLoyalty().fetchSummary();

  protected readonly tierName = computed(() =>
    this.values.data()?.tier ? extractTranslated(this.values.data()!.tier!, 'name', this.i18n.locale()) : undefined,
  );
}
