import { Component, input } from '@angular/core';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './specifications-panel.i18n';

/**
 * The product's specifications as a two-column table: what is measured
 * and its value, one ruled row each. Shared by the product page's
 * description tab (beside the text), its specifications tab and the
 * phone's accordion.
 */
interface Specification {
  label: string;
  value: string | number;
}

@Component({
  selector: 'app-product-specifications-panel',
  host: { 'data-host': '' },
  templateUrl: './specifications-panel.html',
})
export class ProductSpecificationsPanel {
  readonly specifications = input.required<Specification[]>();

  protected readonly i18n = useStoreI18n('components/Product/SpecificationsPanel', MESSAGES);
}
