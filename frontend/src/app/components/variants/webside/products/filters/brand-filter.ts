import { Component, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiScrollArea } from '@ui/scroll-area/scroll-area';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { BrandOption } from '@app/utils/brand-options';
import { MESSAGES } from './brand-filter.i18n';

/**
 * Brand Filter Component
 *
 * The brands as multi-select rows, each with how many products in the
 * listing carry it. The options (and the quick search's narrowing of them)
 * come from the sidebar, which builds them from the shared brand data.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-brand-filter',
  imports: [UiBadge, UiIcon, UiScrollArea],
  host: { 'data-host': '' },
  templateUrl: './brand-filter.html',
})
export class WebsideProductsFiltersBrandFilter {
  readonly options = input.required<BrandOption[]>();

  protected readonly cx = cx;

  private readonly productFilters = useProductFilters();
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/BrandFilter', MESSAGES);

  protected async toggleBrand(id: string) {
    const rest = this.productFilters.filters().brands.filter((value) => value !== id);
    await this.productFilters.updateFilters({
      brands: this.productFilters.filters().brands.includes(id) ? rest : [...rest, id],
    });
  }
}
