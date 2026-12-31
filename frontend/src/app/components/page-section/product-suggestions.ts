import { Component, computed, input } from '@angular/core';
import { hasChanged } from '@core/reactivity';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { ProductSuggestions } from '@app/components/product/suggestions';
import { useProductPage } from '@app/composables/use-product-page';
import { useStoreFeature } from '@app/composables/use-store-feature';

/**
 * The products suggested beside the one the page is of (`product_suggestions`):
 * related ones, or for a product that cannot be bought its replacements; the
 * engine's own slot decides which. Nothing while the store has them off.
 */
@Component({
  selector: 'app-page-section-product-suggestions',
  imports: [ProductSuggestions],
  host: { 'data-host': '' },
  templateUrl: './product-suggestions.html',
})
export class PageSectionProductSuggestions {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly suggestionsEnabled = useStoreFeature('productSuggestions');
  protected readonly productPage = useProductPage();
  protected readonly surface = computed(() => (this.productPage.productStock() === 0 ? 'out_of_stock' : 'pdp'));
  protected readonly suggestionsChanged = hasChanged(this.surface, () => this.productPage.product()?.id);
}
