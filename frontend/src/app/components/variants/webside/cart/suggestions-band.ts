import { Component, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { WebsideProductSuggestions } from '@app/components/variants/webside/product/suggestions';
import { useCartSuggestions } from '@app/composables/use-cart-suggestions';

/** webside's strip of the products suggested with a cart its store saved (`product_suggestions` on the cart), in the cart's measure. */
@Component({
  selector: 'app-webside-cart-suggestions-band',
  imports: [UiDynamic, WebsidePageWrapper],
  host: { 'data-host': '' },
  template: `
    @if (state(); as vm) {
      @if (vm.asked()) {
        <app-webside-page-wrapper [rootClass]="cx('max-w-6xl', rootClass())" [rootAttrs]="rootAttrs()">
          @for (key of [vm.asked()!.surface]; track key) {
            <ng-container [uiDynamic]="WebsideProductSuggestions" [uiDynamicProps]="vm.asked()!" />
          }
        </app-webside-page-wrapper>
      }
    }
  `,
})
export class WebsideCartSuggestionsBand {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly WebsideProductSuggestions = WebsideProductSuggestions;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const asked = await useCartSuggestions();
    return { asked };
  });
}
