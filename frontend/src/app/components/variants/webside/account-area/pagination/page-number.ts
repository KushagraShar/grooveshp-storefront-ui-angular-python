import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import type { ButtonOptions } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { UiPagination } from '@ui/pagination/pagination';
import { useDevice } from '@app/composables/use-device';
import { pageOfQuery } from '@app/utils/page-link';

@Component({
  selector: 'app-webside-account-area-pagination-page-number',
  imports: [UiPagination],
  host: { 'data-host': '' },
  templateUrl: './page-number.html',
})
export class WebsideAccountAreaPaginationPageNumber {
  readonly count = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly pageSize = input<number, number | undefined>(10, { transform: orDefault<number>(10) });
  readonly page = input<number, number | undefined>(1, { transform: orDefault<number>(1) });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('md', {
    transform: orDefault<ButtonOptions['size']>('md'),
  });

  protected readonly vm = setup(() => {
    const route = useRoute();
    const { isMobileOrTablet } = useDevice();
    const localePath = useLocalePath();
    const currentPage = signal(this.page());
    const maxVisibleButtons = computed(() => (isMobileOrTablet() ? 2 : 3));
    const items = signal(Array(this.count()));
    const totalPages = computed(() => Math.ceil(this.count() / this.pageSize()));
    const prevPageUrl = computed(() => {
      if (currentPage() <= 1) return null;
      return localePath({
        path: route.path,
        query: { ...route.query, page: currentPage() - 1 },
      });
    });
    const nextPageUrl = computed(() => {
      if (currentPage() >= totalPages()) return null;
      return localePath({
        path: route.path,
        query: { ...route.query, page: currentPage() + 1 },
      });
    });
    useHead({
      // Inline array (not an accumulator) so ``rel`` keeps its literal type —
      // unhead v3 types ``Link`` as a union discriminated by ``rel``. Falsy
      // entries are dropped by unhead.
      link: () => [
        prevPageUrl() ? { rel: 'prev', href: prevPageUrl()! } : undefined,
        nextPageUrl() ? { rel: 'next', href: nextPageUrl()! } : undefined,
      ],
    });
    watch(
      () => currentPage(),
      async () => {
        await navigateTo(
          localePath({
            path: route.path,
            query: { page: currentPage(), ordering: route.query?.ordering, category: route.query?.category },
          }),
        );
      },
    );
    watch(
      () => route.query,
      () => {
        currentPage.set(pageOfQuery(route.query));
      },
    );
    return { isMobileOrTablet, currentPage, maxVisibleButtons, items, totalPages };
  });
}
