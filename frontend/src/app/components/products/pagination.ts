import { Component, input, output } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPagination } from '@ui/pagination/pagination';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './pagination.i18n';

/**
 * The page row under a product grid: previous and next as outlined
 * circles, the pages between them, the current one in ink.
 *
 * `to` makes every page a real link, so a crawler can walk the
 * catalogue and a shopper can open page 3 in a new tab; `update:page`
 * still fires for the in-page update.
 */
@Component({
  selector: 'app-products-pagination',
  imports: [UiPagination],
  host: { 'data-host': '' },
  templateUrl: './pagination.html',
})
export class ProductsPagination {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly itemsPerPage = input.required<number>();
  readonly to = input.required<(page: number) => RouteLocationRaw>();

  readonly pageChange = output<number>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Products/Pagination', MESSAGES);
  protected readonly device = useDevice();
}
