import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import type { CategoryNode } from '@app/utils/category-tree';
import { pathLocation } from '@app/utils/route';

/**
 * One level of the category tree (`ProductsFiltersCategoryTree`), drawing the next
 * level below each category on the path to the current one.
 */
@Component({
  selector: 'app-products-filters-category-tree-level',
  imports: [UiAttrs, UiLink],
  host: { 'data-host': '' },
  templateUrl: './category-tree-level.html',
})
export class ProductsFiltersCategoryTreeLevel {
  readonly nodes = input.required<CategoryNode[]>();

  /** Root → the current category, by id. */
  readonly trailIds = input.required<number[]>();

  readonly depth = input<number>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly pathLocation = pathLocation;
  protected readonly cx = cx;

  protected readonly localePath = useLocalePath();
  protected readonly level = computed(() => this.depth() ?? 0);
  protected readonly currentId = computed(() => this.trailIds().at(-1));

  // The current category's own children are the next step down, set a
  // weight lighter than the path that leads to them.
  protected readonly isNextStep = computed(
    () => this.level() > 0 && this.trailIds()[this.level() - 1] === this.currentId(),
  );
}
