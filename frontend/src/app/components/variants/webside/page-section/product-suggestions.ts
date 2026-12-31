import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { WebsideProductBand } from '@app/components/variants/webside/product/band';
import { WebsideProductSuggestionStrip } from '@app/components/variants/webside/product/suggestion-strip';
import { useProductPage } from '@app/composables/use-product-page';
import { useStoreFeature } from '@app/composables/use-store-feature';

/**
 * webside's strip of products suggested beside the one the page is of.
 * A product that cannot be bought has its replacements in the buy box instead
 * (`Storefront/ProductDetail`).
 */
@Component({
  selector: 'app-webside-page-section-product-suggestions',
  imports: [WebsideProductBand, WebsideProductSuggestionStrip],
  host: { 'data-host': '' },
  template: `
    @if (productPage.product() && suggestionsEnabled() && productPage.productStock() > 0) {
      <app-webside-product-band [rootClass]="rootClass()" [rootAttrs]="rootAttrs()">
        <app-webside-product-suggestion-strip surface="pdp" [seedId]="productPage.product()!.id" rootClass="mt-10" />
      </app-webside-product-band>
    }
  `,
})
export class WebsidePageSectionProductSuggestions {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly suggestionsEnabled = useStoreFeature('productSuggestions');
  protected readonly productPage = useProductPage();
}
