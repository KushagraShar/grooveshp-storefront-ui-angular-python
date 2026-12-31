import { Component, signal } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { UiButton } from '@ui/button/button';
import { UiChip } from '@ui/chip/chip';
import type { WhatsNewSummary } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { MESSAGES } from './whats-new.i18n';

@Component({
  selector: 'app-builder-whats-new',
  imports: [UiButton, UiChip],
  host: { 'data-host': '' },
  templateUrl: './whats-new.html',
})
export class BuilderWhatsNew {
  protected readonly i18n = useStoreI18n('components/Builder/WhatsNew', MESSAGES);
  protected readonly summary = signal<WhatsNewSummary | undefined>(undefined);

  constructor() {
    // After the editor has drawn: the button is a convenience, the editor never waits for it.
    onMounted(async () => {
      try {
        this.summary.set(await $api<WhatsNewSummary>('/api/builder/whats-new'));
      } catch (error) {
        // Without the count there is no button; the editor works on.
        log.warn({ tag: 'builder', message: 'whats new summary failed', error });
      }
    });
  }
}
