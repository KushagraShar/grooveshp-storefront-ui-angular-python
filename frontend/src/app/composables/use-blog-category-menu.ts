import { computed } from '@angular/core';
import { useI18n } from '@core/i18n';
import { blogCategoryMenu } from '@app/utils/blog-category-menu';
import { payloadCachedData } from '@app/utils/payload-cached-data';
import { useApi } from './use-api';
import { BLOG_CATEGORIES_LIMIT } from './use-blog-categories';
import { useStoreFeature } from './use-store-feature';

/**
 * The blog's topics as a menu: the header's Blog dropdown and the phone
 * menus' Blog section, in every design. The blog's counterpart of
 * `useCategoryMenu`, and shaped the same way: its own request, cut down
 * to what the menus draw before it reaches the payload (`transform`),
 * since the menus sit on every page. The blog's own pages read the
 * whole list under `useBlogCategories`'s key; both are one cached route
 * on the server.
 *
 * Gated on the `blog` feature, and the REQUEST is what is gated: a
 * store with the blog off asks for nothing. A list that failed to load
 * is an empty menu.
 */
export interface BlogCategoryMenuEntry {
  id: number;
  label: string;
  /** The topic's page, before the locale prefix. */
  to: string;
  /** One of the page builder's icons, `''` for none: drawn instead of the picture. */
  icon: string;
  imagePath: string;
  /** Published posts in the topic. */
  postCount: number;
}

export function useBlogCategoryMenu() {
  const { locale } = useI18n();
  const enabled = useStoreFeature('blog');

  const { data } = useApi('/api/blog/categories', {
    key: computed(() => `blog-category-menu-${locale()}`),
    query: computed(() => ({ pageSize: BLOG_CATEGORIES_LIMIT, languageCode: locale() })),
    dedupe: 'defer',
    enabled,
    // Read by menus that mount after hydration too (the phone menus).
    getCachedData: payloadCachedData,
    transform: (page) => blogCategoryMenu(page.results, locale()),
  });

  const entries = computed<BlogCategoryMenuEntry[]>(() => (enabled() ? (data() ?? []) : []));

  return {
    blogCategories: entries,
    hasBlogCategories: computed(() => entries().length > 0),
  };
}
