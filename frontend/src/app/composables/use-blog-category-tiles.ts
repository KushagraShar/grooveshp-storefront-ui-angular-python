import { computed } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogCategory } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { extractTranslated } from '@app/utils/translate';
import type { ButtonElementProps } from './use-button-element';

/**
 * The tiles of `blog_categories`' `tiles` layout, whatever their look
 * (`PageSection/BlogCategoryTiles`, `PageSection/BlogCategoryTilesBold`): each
 * category's icon (`BlogCategory.icon`, else its picture), name, post count and
 * page; and the `seeAllButton` part with `{count}` in its label read as how
 * many posts the categories hold between them («Όλα τα {count} άρθρα»), so
 * the figure never goes stale.
 */
export function useBlogCategoryTiles(
  props: { categories: ResolvedQuery<BlogCategory, DataDescriptor<'blogCategory'>>; seeAllButton?: ButtonElementProps },
  postsLabel: (count: number) => string,
) {
  const { locale, n } = useI18n();
  const localePath = useLocalePath();

  const tiles = computed(() =>
    props.categories.items.map((category) => ({
      id: category.id,
      name: extractTranslated(category, 'name', locale()) ?? '',
      icon: category.icon || undefined,
      imagePath: category.mainImagePath,
      posts: postsLabel(category.postCount),
      to: localePath({ name: 'blog-category-id-slug', params: { id: category.id, slug: category.slug } }),
    })),
  );

  const seeAllPart = computed(() => {
    const part = props.seeAllButton;
    if (!part?.label?.includes('{count}')) return part;
    const total = props.categories.items.reduce((sum, category) => sum + category.postCount, 0);
    return { ...part, label: part.label.replaceAll('{count}', n(total)) };
  });

  return { tiles, seeAllPart };
}
