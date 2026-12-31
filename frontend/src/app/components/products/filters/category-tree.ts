import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { cx } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { useCategoryForest } from '@app/composables/use-category-forest';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductsFiltersCategoryTreeLevel } from './category-tree-level';
import { MESSAGES } from './category-tree.i18n';

/**
 * The filter column's categories: the store's tree as links, opened
 * along the path to the page's own category, which is marked.
 *
 * Links, not checkboxes: a category is a page of its own (its own
 * title, description, canonical URL), so choosing one goes there —
 * and a crawler can follow the tree. "All products" tops it: the way
 * back out of a category. Each count is the products
 * anywhere beneath it under the other filters (`utils/category-tree.ts`).
 */
@Component({
  selector: 'app-products-filters-category-tree',
  imports: [ProductsFiltersCategoryTreeLevel, UiLink],
  host: { 'data-host': '' },
  templateUrl: './category-tree.html',
})
export class ProductsFiltersCategoryTree {
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Products/Filters/CategoryTree', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly categoryForest = useCategoryForest();

  // The store-wide listing has no trail: that page is "all products".
  protected readonly onIndex = computed(() => this.categoryForest.trail().length === 0);

  protected readonly trailIds = computed(() => this.categoryForest.trail().map((node) => node.id));
}
