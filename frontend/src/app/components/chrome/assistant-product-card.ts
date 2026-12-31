import { Component, computed, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { cx } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { ProductRetrieve } from '@shared/openapi/types.gen';
import { ButtonProductAddToCart } from '@app/components/button/product/add-to-cart';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ProductPriorPrice } from '@app/components/product/prior-price';
import { useShopperPrice } from '@app/composables/use-shopper-price';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { lowStockLeft } from '@app/utils/stock';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './assistant-product-card.i18n';

/**
 * One product in the assistant's reply: a compact tile the chat panel
 * scrolls sideways. The product comes from the storefront's own API, not
 * from the assistant, so the price is the one this shopper pays (wholesale
 * included, via `useShopperPrice`) and Add to cart is the product card's
 * own button, with its stock rules and toasts.
 */
@Component({
  selector: 'app-chrome-assistant-product-card',
  imports: [ButtonProductAddToCart, ImgWithFallback, LinkTo, ProductPricePerUnit, ProductPriorPrice],
  host: { 'data-host': '' },
  templateUrl: './assistant-product-card.html',
})
export class ChromeAssistantProductCard {
  readonly product = input.required<ProductRetrieve>();

  readonly navigate = output<void>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Chrome/AssistantProductCard', MESSAGES);
    const { $i18n } = useApp();
    const localePath = useLocalePath();
    const { productUrl } = useUrls();
    const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(
      () => this.product().id,
      this.product,
    );
    const name = computed(() => extractTranslated(this.product(), 'name', locale()) ?? '');
    const to = computed(() => localePath({ path: productUrl(this.product().id, this.product().slug) }));
    const outOfStock = computed(() => (this.product().stock ?? 0) <= 0);
    const lowStockCount = computed(() => lowStockLeft(this.product()));
    return { t, $i18n, displayFinalPrice, wasPrice, announcement, perUnit, name, to, outOfStock, lowStockCount };
  });
}
