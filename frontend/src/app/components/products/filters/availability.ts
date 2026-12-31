import { Component } from '@angular/core';
import { UiSwitch } from '@ui/switch/switch';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './availability.i18n';

// Right-aligned switches under left-aligned labels, as the design draws them.
const SWITCH_UI = {
  root: 'w-full flex-row-reverse',
  wrapper: 'm-0 w-full',
  label: 'cursor-pointer text-sm font-semibold text-default',
};

/**
 * Two switches that narrow the listing: only what can be bought now, and
 * only what is marked down. "On offer" is a product's own markdown — the
 * discount its card shows — not a cart promotion. Flipping one writes the
 * URL; the listing follows.
 */
@Component({
  selector: 'app-products-filters-availability',
  imports: [UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './availability.html',
})
export class ProductsFiltersAvailability {
  protected readonly SWITCH_UI = SWITCH_UI;

  protected readonly i18n = useStoreI18n('components/Products/Filters/Availability', MESSAGES);
  protected readonly productFilters = useProductFilters();
}
