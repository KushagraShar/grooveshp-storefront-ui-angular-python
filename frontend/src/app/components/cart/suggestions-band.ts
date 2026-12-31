import { Component, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { ProductSuggestions } from '@app/components/product/suggestions';
import { useCartSuggestions } from '@app/composables/use-cart-suggestions';

/** The products suggested with a cart its store saved (`product_suggestions` on the cart). */
@Component({
  selector: 'app-cart-suggestions-band',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './suggestions-band.html',
})
export class CartSuggestionsBand {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly ProductSuggestions = ProductSuggestions;

  protected readonly state = asyncSetup(async () => {
    const asked = await useCartSuggestions();
    return { asked };
  });
}
