import { Component, computed, input } from '@angular/core';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { shareText } from '@app/utils/share-text';
import { MESSAGES } from './links.i18n';

@Component({
  selector: 'app-share-links',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './links.html',
})
export class ShareLinks {
  readonly title = input.required<string>();
  readonly url = input.required<string>();
  readonly size = input.required<ButtonOptions['size']>();
  readonly variant = input.required<ButtonOptions['variant']>();

  private readonly i18n = useStoreI18n('components/Share/Links', MESSAGES);
  private readonly text = computed(() => encodeURIComponent(shareText(this.title(), this.url())));

  // Messenger's Send dialog requires a Facebook app ID and does not support
  // phones. On phones Messenger is available through the native share sheet.
  protected readonly links = computed(() => [
    { href: `https://wa.me/?text=${this.text()}`, icon: 'i-mdi-whatsapp', label: this.i18n.t('whatsapp') },
    { href: `viber://forward?text=${this.text()}`, icon: 'i-brand-viber', label: this.i18n.t('viber') },
  ]);
}
