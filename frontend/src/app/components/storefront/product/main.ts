import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useElementBounding, useShare } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { reactiveState } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiTransition } from '@core/transition';
import { UiAccordion } from '@ui/accordion/accordion';
import type { AccordionItem } from '@ui/accordion/accordion';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiTabs } from '@ui/tabs/tabs';
import type { TabsItem } from '@ui/tabs/tabs';
import type { ProductAlertKindEnum } from '@shared/openapi/types.gen';
import { ButtonProductAddToCart } from '@app/components/button/product/add-to-cart';
import { ButtonProductAddToFavourite } from '@app/components/button/product/add-to-favourite';
import { LegalGuaranteeReminder } from '@app/components/legal-guarantee/reminder';
import { LoyaltyPointsBadge } from '@app/components/loyalty/points-badge';
import { PageSectionBand } from '@app/components/page-section/band';
import { PageSectionOpenSlot } from '@app/components/page-section/open-slot';
import { PageSectionProductReviews as ProductReviewsBand } from '@app/components/page-section/product-reviews';
import { PageSectionProductSuggestions as ProductSuggestionsBand } from '@app/components/page-section/product-suggestions';
import { PageRecordTrail as RecordTrail } from '@app/components/page/record-trail';
import { ProductAssurances } from '@app/components/product/assurances';
import { ProductDescriptionPanel } from '@app/components/product/description-panel';
import { ProductImage } from '@app/components/product/image';
import { ProductImages } from '@app/components/product/images';
import { ProductNotifyMe } from '@app/components/product/notify-me';
import { ProductOffers } from '@app/components/product/offers';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ProductPriceTrendDialog } from '@app/components/product/price-trend-dialog';
import { ProductPriorPrice } from '@app/components/product/prior-price';
import { ProductRating } from '@app/components/product/rating';
import { ProductReviewsOrigin } from '@app/components/product/reviews/origin';
import { ProductSafety } from '@app/components/product/safety';
import { ProductSpecificationsPanel } from '@app/components/product/specifications-panel';
import { ProductVariantSelector } from '@app/components/product/variant-selector';
import { ShareLinks } from '@app/components/share/links';
import { ShippingFreeShippingNotice } from '@app/components/shipping/free-shipping-notice';
import { StorefrontProductDetail as ProductDetail } from '@app/components/storefront/product-detail';
import { useDevice } from '@app/composables/use-device';
import { useDispatchCutoff } from '@app/composables/use-dispatch-cutoff';
import { useProductPage } from '@app/composables/use-product-page';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useUrls } from '@app/composables/use-urls';
import type { ElementGroupProps } from '@app/utils/element-types';
import { lowStockLeft } from '@app/utils/stock';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './main.i18n';
import { StorefrontProductStandardPage as StandardPage } from './standard-page';

// One file for the whole page: the page and its other sections are asked for
// through this one, which every product page draws. As files of their own,
// what they share broke into 24 more requests and 22 kB more script a page.
// The standard page draws this file's own component, which the cycle allows:
// it names it in a `forwardRef`, read when the page renders, never while the
// files load.
export { ProductReviewsBand, ProductSuggestionsBand };

/** The page body every design shares, with this design's standard page and breadcrumb. */
@Component({
  selector: 'app-product-page',
  imports: [ProductDetail],
  host: { 'data-host': '' },
  template: `
    <app-storefront-product-detail
      [productId]="productId()"
      [standardPage]="StandardPage"
      [recordTrail]="RecordTrail"
    />
  `,
})
export class ProductPage {
  readonly productId = input.required<string>();

  protected readonly StandardPage = StandardPage;
  protected readonly RecordTrail = RecordTrail;
}

/**
 * The product page's anchor (`PAGE_ANCHORS`): everything a shopper decides and
 * buys with. Nothing here is a setting, so no saved page can lose the price,
 * the stock, the buy button, the safety information or the reminder of the
 * legal guarantee. The product is the page's (`useProductPage`).
 */
@Component({
  selector: 'app-storefront-product-main',
  imports: [
    ButtonProductAddToCart,
    ButtonProductAddToFavourite,
    LegalGuaranteeReminder,
    LoyaltyPointsBadge,
    PageSectionBand,
    PageSectionOpenSlot,
    ProductAssurances,
    ProductDescriptionPanel,
    ProductImage,
    ProductImages,
    ProductNotifyMe,
    ProductOffers,
    ProductPricePerUnit,
    ProductPriceTrendDialog,
    ProductPriorPrice,
    ProductRating,
    ProductReviewsOrigin,
    ProductSafety,
    ProductSpecificationsPanel,
    ProductVariantSelector,
    ShareLinks,
    ShippingFreeShippingNotice,
    UiAccordion,
    UiAttrs,
    UiBadge,
    UiButton,
    UiContainer,
    UiInputNumber,
    UiSlot,
    UiTabs,
    UiTransition,
  ],
  host: { 'data-host': '' },
  templateUrl: './main.html',
})
export class StorefrontProductMain {
  /** The open slot under the promises (`product_main`'s `static`): the elements a merchant added. */
  readonly extras = input<ElementGroupProps>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  private readonly buyRowRef = viewChild<ElementRef<HTMLElement>>('buyRowRef');
  private readonly buyRow = computed(() => this.buyRowRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Storefront/Product/Main', MESSAGES);
  protected readonly device = useDevice();

  // A browse-only store takes no orders: no quantity, no add-to-cart, no
  // sticky buy bar, no free-shipping meter. Prices and product info stay.
  protected readonly cartEnabled = useStoreFeature('cart');

  private readonly stickyAddToCartPreferred = useStorePreference('stickyAddToCart');
  protected readonly stickyAddToCartEnabled = computed(() => this.cartEnabled() && this.stickyAddToCartPreferred());
  protected readonly productAlertsEnabled = useStoreFeature('productAlerts');
  protected readonly priceHistoryEnabled = useStoreFeature('priceHistory');
  protected readonly userSession = useUserSession();
  private readonly localePath = useLocalePath();
  private readonly urls = useUrls();
  protected readonly selectorQuantity = signal(1);
  private readonly elementBounding = useElementBounding(this.buyRow);
  protected readonly showStickyAddToCart = computed(() => this.elementBounding.bottom() < 0);
  protected readonly productPage = useProductPage();
  protected readonly dispatchCutoff = useDispatchCutoff(() => this.productPage.productStock() > 0);

  protected readonly formatProductPrice = (price?: number) => {
    return this.i18n.n(price || 0, 'currency');
  };

  protected readonly shareOptions = reactiveState({
    title: this.productPage.productName(),
    text: extractTranslated(this.productPage.product(), 'description', this.i18n.locale()) || '',
    url: isClient
      ? new URL(
          this.localePath({
            path: this.urls.productUrl(this.productPage.product()!.id, this.productPage.product()!.slug),
          }),
          window.location.origin,
        ).href
      : '',
  });

  protected readonly share = useShare(this.shareOptions);

  protected readonly startShare = async () => {
    try {
      await this.share.share();
    } catch (error) {
      log.error({ action: 'share:failed', error });
    }
  };

  /**
   * The stock line under the variants. The dot carries the status colour
   * (a fill); the words stay in the default text colour, since the status
   * colours do not reach AA as text.
   */
  protected readonly stockLine = computed(() => {
    if (this.productPage.productStock() <= 0) return { label: this.i18n.t('out_of_stock'), dot: 'bg-error' };
    const left = this.productPage.product() ? lowStockLeft(this.productPage.product()!) : null;
    if (left) return { label: this.i18n.t('low_stock', { count: left }, left), dot: 'bg-warning' };
    return { label: this.i18n.t('in_stock'), dot: 'bg-success' };
  });

  /** What the announced reduction saves against its prior price, beside the struck price. */
  protected readonly saving = computed(() =>
    this.productPage.announcement() && this.productPage.displayFinalPrice() !== undefined
      ? this.productPage.announcement()!.priorPrice - this.productPage.displayFinalPrice()!
      : 0,
  );

  protected readonly priceDropOffered = computed(
    () =>
      this.productAlertsEnabled() &&
      !!this.productPage.product()?.priceDropAlertsEnabled &&
      (this.productPage.displayFinalPrice() ?? 0) > 0,
  );

  /**
   * The alerts dialog, mounted on its first open. The shopper's alerts are
   * one read per page (`useProductActiveAlert`): unless a sold-out card on
   * the page has read them already, they are read then.
   */
  protected readonly notify = reactiveState({ mounted: false, open: false, kind: 'restock' as ProductAlertKindEnum });

  // The price trend dialog, mounted on its first open like the alerts one:
  // its body asks for the history only then.
  protected readonly priceTrend = reactiveState({ mounted: false, open: false });

  // TabsItem's value may be a number, AccordionItem's may not: two lists.
  protected readonly productTabs = computed<TabsItem[]>(() => [
    { label: this.i18n.t('description'), value: 'description', slot: 'description' },
    { label: this.i18n.t('specifications'), value: 'specifications', slot: 'specifications' },
  ]);

  protected readonly productAccordionItems = computed<AccordionItem[]>(() => [
    { label: this.i18n.t('description'), value: 'description' },
    { label: this.i18n.t('specifications'), value: 'specifications' },
  ]);

  protected openPriceTrend() {
    this.priceTrend.mounted = true;
    this.priceTrend.open = true;
  }

  protected openNotify(kind: ProductAlertKindEnum) {
    this.notify.kind = kind;
    this.notify.mounted = true;
    this.notify.open = true;
  }
}
