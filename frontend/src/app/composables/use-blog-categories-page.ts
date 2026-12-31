import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import type { BlogCategory } from '@shared/openapi/types.gen';
import type { PaginationType } from '@shared/types/pagination';
import { useApi } from './use-api';
import { useListPage } from './use-list-page';
import { usePagination } from './use-pagination';

/**
 * One page of the blog's categories, for the categories index
 * (`components/blog/categories/list.ts` and the tenants' own drawing of it):
 * the page
 * in the URL, a page of the drawing's size, in the page's language.
 *
 * Shared so the request is decided once; a page change is a request of its
 * own. Call it from a component's setup, with the page size the
 * drawing lays out.
 */
export async function useBlogCategoriesPage(options: {
  paginationType: MaybeSignal<PaginationType>;
  pageSize: MaybeSignal<number>;
}) {
  const { locale } = useApp().$i18n;

  const page = useListPage();
  const pageSize = computed(() => toValue(options.pageSize));
  const paginationType = computed(() => toValue(options.paginationType));

  const request = useApi('/api/blog/categories', {
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      page,
      pageSize,
      paginationType,
      languageCode: locale,
    },
  });

  const { data: categories, status } = await request;

  const pagination = computed(() => {
    if (!categories()?.count) return;
    return usePagination<BlogCategory>(categories()!);
  });

  return { categories, status, pagination };
}
