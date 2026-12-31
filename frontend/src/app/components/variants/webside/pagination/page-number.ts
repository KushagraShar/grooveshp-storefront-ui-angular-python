import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import type { ButtonOptions } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { UiPagination } from '@ui/pagination/pagination';
import { useDevice } from '@app/composables/use-device';
import { pageLocation } from '@app/utils/page-link';

@Component({
  selector: 'app-webside-pagination-page-number',
  imports: [UiPagination],
  host: { 'data-host': '' },
  templateUrl: './page-number.html',
})
export class WebsidePaginationPageNumber {
  readonly count = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly pageSize = input<number, number | undefined>(10, { transform: orDefault<number>(10) });
  readonly page = input<number, number | undefined>(1, { transform: orDefault<number>(1) });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('md', {
    transform: orDefault<ButtonOptions['size']>('md'),
  });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly route = useRoute();
  protected readonly device = useDevice();
  private readonly localePath = useLocalePath();
  protected readonly maxVisibleButtons = computed(() => (this.device.isMobileOrTablet() ? 2 : 3));
  protected readonly totalPages = computed(() => Math.ceil(this.count() / this.pageSize()));

  /** Every page a real link (`pageLocation`), so a crawler can walk the list. */
  protected readonly to = (target: number) => pageLocation(this.route, target);

  private readonly prevPageUrl = computed(() => {
    if (this.page() <= 1) return null;
    return this.localePath(pageLocation(this.route, this.page() - 1));
  });

  private readonly nextPageUrl = computed(() => {
    if (this.page() >= this.totalPages()) return null;
    return this.localePath(pageLocation(this.route, this.page() + 1));
  });

  constructor() {
    useHead({
      // Inline array (not an accumulator) so ``rel`` keeps its literal type —
      // unhead v3 types ``Link`` as a union discriminated by ``rel``. Falsy
      // entries are dropped by unhead.
      link: () => [
        this.prevPageUrl() ? { rel: 'prev', href: this.prevPageUrl()! } : undefined,
        this.nextPageUrl() ? { rel: 'next', href: this.nextPageUrl()! } : undefined,
      ],
    });
  }
}
