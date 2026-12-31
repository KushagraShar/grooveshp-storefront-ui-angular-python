import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { blogCategoryPath } from '@shared/utils/entity-paths';
import { extractTranslated } from '@app/utils/translate';
import { useBlogCategories } from './use-blog-categories';

/**
 * Each blog category's name in the page's language, and its page's path at
 * its current slug, by id: for a band of posts, which carries only its posts'
 * category ids and its rule's category id.
 *
 * Gated on the `blog` feature, and the REQUEST is what is gated: a
 * store with the blog off fetches nothing.
 */
export async function useBlogCategoryNames() {
  const { $i18n } = useApp();
  const { request, categories } = useBlogCategories();
  await request;

  const byId = computed(() => new Map(categories().map((category) => [category.id, category])));

  return {
    name: (id: number): string | undefined => {
      const category = byId().get(id);
      return (category && extractTranslated(category, 'name', $i18n.locale())) || undefined;
    },
    path: (id: number): string | undefined => {
      const category = byId().get(id);
      return category ? blogCategoryPath(category.id, category.slug) : undefined;
    },
  };
}
