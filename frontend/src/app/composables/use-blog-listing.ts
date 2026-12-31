import { computed } from '@angular/core';
import { useState } from '@core/app-context';
import { useI18n, useLocalePath } from '@core/i18n';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import { useRoute } from '@core/routing/router';
import type { BlogPost } from '@shared/openapi/types.gen';
import { PaginationCursorStateEnum } from '@shared/types/enum/index';
import type { CursorState, PaginationType } from '@shared/types/pagination';
import { extractTranslated } from '@app/utils/translate';
import { useApi } from './use-api';
import { useBlogCategories } from './use-blog-categories';
import { useListPage } from './use-list-page';
import { usePagination } from './use-pagination';

/**
 * The blog index's data: one page of posts, filtered by the URL
 * (`?category`, `?search`, `?tags`, `?author`, `?page`, `?ordering`),
 * the store's categories with their names, and the links of the filter
 * pills that go with them.
 *
 * Shared by every drawing of the index (`components/blog/posts/list.ts` and the
 * tenants' own), so the request and the filter links are decided once.
 * The filter is the URL, like every other, so a filtered
 * page can be shared and the back button undoes it.
 */
export async function useBlogListing(options: {
  paginationType: MaybeSignal<PaginationType>;
  pageSize: MaybeSignal<number>;
  /** The ordering when the URL names none. */
  defaultOrdering?: string;
  /**
   * Whether the drawing shows category names or filter pills. A drawing
   * with neither asks for no categories (default: true).
   */
  categories?: boolean;
}) {
  const route = useRoute();
  const localePath = useLocalePath();
  const { locale } = useI18n();
  const cursorState = useState<CursorState>('cursor-state');

  const paginationType = computed(() => toValue(options.paginationType));
  const pageSize = computed(() => toValue(options.pageSize));

  const defaultOrdering = options.defaultOrdering || '-createdAt';
  const ordering = computed(() => route.query.ordering || defaultOrdering);
  const id = computed(() => route.query.id);
  const author = computed(() => route.query.author);
  const slug = computed(() => route.query.slug);
  const tags = computed(() => route.query.tags);
  const category = computed(() => route.query.category);
  const search = computed(() => route.query.search);
  const page = useListPage(
    computed(() =>
      Boolean(category() || search() || tags() || author() || id() || slug() || ordering() !== defaultOrdering),
    ),
  );
  const cursor = computed(() => cursorState()[PaginationCursorStateEnum.BLOG_POSTS]);

  const postsRequest = useApi('/api/blog/posts', {
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      page: page,
      ordering: ordering,
      id: id,
      author: author,
      slug: slug,
      tags: tags,
      category: category,
      search: search,
      cursor: cursor,
      pageSize: pageSize,
      paginationType: paginationType,
      languageCode: locale,
    },
  });

  // The posts carry their category as an id; the names, and the filter
  // pills, come from the store's categories. Started beside the posts,
  // which they do not depend on, and awaited with them.
  const categoriesRequest = options.categories === false ? undefined : useBlogCategories();

  const { data: posts, status } = await postsRequest;
  await categoriesRequest?.request;
  const categories = computed(() => categoriesRequest?.categories() ?? []);

  const categoryNames = computed(
    () => new Map(categories().map((entry) => [entry.id, extractTranslated(entry, 'name', locale()) ?? ''])),
  );

  const pills = computed(() =>
    categories()
      .filter((entry) => entry.postCount > 0)
      .map((entry) => ({
        id: entry.id,
        label: extractTranslated(entry, 'name', locale()) ?? '',
        to: localePath({
          path: route.path,
          query: { ...route.query, category: String(entry.id), page: undefined },
        }),
        active: String(category()) === String(entry.id),
      })),
  );

  const allPill = computed(() => ({
    to: localePath({
      path: route.path,
      query: { ...route.query, category: undefined, page: undefined },
    }),
    active: !category(),
  }));

  // Every filter and the search cleared: the way out of an empty result.
  const unfilteredTo = computed(() => localePath({ path: route.path }));

  const isFiltered = computed(() => Boolean(category() || search() || tags() || author()));

  const isFirstPage = computed(() => page() === 1);

  const pagination = computed(() => {
    if (posts()) {
      return usePagination<BlogPost>(posts()!);
    }
    return null;
  });

  return {
    posts,
    status,
    pagination,
    categoryNames,
    pills,
    allPill,
    unfilteredTo,
    isFiltered,
    isFirstPage,
  };
}
