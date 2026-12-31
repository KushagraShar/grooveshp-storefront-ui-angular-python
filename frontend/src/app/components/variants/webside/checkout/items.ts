import { Component } from '@angular/core';
import { useApp } from '@core/app-context';
import { useI18n } from '@core/i18n';
import { UiSlot } from '@ui/core/slot';
import { Anchor } from '@app/components/anchor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { useUrls } from '@app/composables/use-urls';
import { useCartStore } from '@app/stores/cart';
import { extractTranslated } from '@app/utils/translate';

@Component({
  selector: 'app-webside-checkout-items',
  imports: [Anchor, ImgWithFallback, ProductPricePerUnit, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './items.html',
})
export class WebsideCheckoutItems {
  protected readonly extractTranslated = extractTranslated;

  protected readonly cartStore = useCartStore();
  protected readonly i18n = useI18n();
  protected readonly nuxtApp = useApp();
  protected readonly urls = useUrls();
}
