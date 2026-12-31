import { Component, input } from '@angular/core';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './specifications-panel.i18n';

interface Specification {
  label: string;
  value: string | number;
}

/**
 * Product specifications panel — shared between PDP tabs (desktop)
 * and accordion (mobile).
 */
@Component({
  selector: 'app-webside-product-specifications-panel',
  host: { 'data-host': '' },
  templateUrl: './specifications-panel.html',
})
export class WebsideProductSpecificationsPanel {
  readonly specifications = input.required<Specification[]>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Product/SpecificationsPanel', MESSAGES);
}
