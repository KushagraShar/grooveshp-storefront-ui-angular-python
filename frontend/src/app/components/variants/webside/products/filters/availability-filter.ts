import { Component } from '@angular/core';
import { UiSwitch } from '@ui/switch/switch';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './availability-filter.i18n';

// Labels on the left, the switches on the right, as the rows above them read.
const SWITCH_UI = {
  root: 'w-full flex-row-reverse',
  wrapper: 'm-0 w-full',
  label: 'cursor-pointer text-sm',
};

/**
 * Availability Filter Component
 *
 * Two switches that narrow the listing: only what can be bought now, and
 * only what is marked down. "On offer" is a product's own markdown, the
 * discount its card shows, not a cart promotion.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-availability-filter',
  imports: [UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './availability-filter.html',
})
export class WebsideProductsFiltersAvailabilityFilter {
  protected readonly SWITCH_UI = SWITCH_UI;

  protected readonly productFilters = useProductFilters();
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/AvailabilityFilter', MESSAGES);
}
