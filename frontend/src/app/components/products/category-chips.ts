import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { useCategoryForest } from '@app/composables/use-category-forest';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './category-chips.i18n';

interface Chip {
  key: string;
  label: string;
  count: number | null;
  to: string;
  current: boolean;
}

/**
 * The row of category chips under a listing's title: where a shopper
 * can go from here, one tap each.
 *
 * A category with subcategories lists them after an "all of it" chip
 * for the page itself. A category without any lists its siblings, so
 * the row still leads somewhere — and the first chip goes back up to
 * the parent. The store-wide listing lists the top-level categories.
 *
 * On a category page a "back" chip comes first: one level up, to the
 * parent category or, from a top-level one, to all products. The filter
 * tree that also leads back lives in the drawer on a phone, so this is
 * the quick way.
 */
@Component({
  selector: 'app-products-category-chips',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './category-chips.html',
})
export class ProductsCategoryChips {
  protected readonly pathLocation = pathLocation;

  protected readonly i18n = useStoreI18n('components/Products/CategoryChips', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly categoryForest = useCategoryForest();

  // Only where no chip of the row already leads there: a category without
  // subcategories lists its siblings after a chip for the parent.
  protected readonly back = computed(() => {
    if (!this.categoryForest.trail().length) return null;
    const parent = this.categoryForest.trail().at(-2);
    const destination = parent
      ? { label: parent.label, to: parent.to }
      : { label: this.i18n.t('all_products'), to: '/products' };
    return this.chips().some((chip) => chip.to === destination.to) ? null : destination;
  });

  protected readonly chips = computed<Chip[]>(() => {
    const current = this.categoryForest.trail().at(-1);
    const scope = current?.children.length ? current : this.categoryForest.trail().at(-2);
    const options = scope ? scope.children : this.categoryForest.forest();
    if (!options.length) return [];

    const all: Chip = scope
      ? {
          key: 'all',
          label: this.i18n.t('all_in', { name: scope.label }),
          count: scope.count,
          to: scope.to,
          current: scope.id === current?.id,
        }
      : {
          key: 'all',
          label: this.i18n.t('all_products'),
          count: options.every((node) => node.count === null)
            ? null
            : options.reduce((sum, node) => sum + (node.count ?? 0), 0),
          to: '/products',
          current: current === undefined,
        };

    return [
      all,
      ...options.map((node) => ({
        key: String(node.id),
        label: node.label,
        count: node.count,
        to: node.to,
        current: node.id === current?.id,
      })),
    ];
  });
}
