import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useElementSize, useElementVisibility, useShare } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { reactiveState } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiAccordion } from '@ui/accordion/accordion';
import type { AccordionItem } from '@ui/accordion/accordion';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useToast } from '@ui/toast/use-toast';
import { LegalGuaranteeReminder } from '@app/components/legal-guarantee/reminder';
import { PageSectionOpenSlot } from '@app/components/page-section/open-slot';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { ProductPriceTrendDialog } from '@app/components/product/price-trend-dialog';
import { ProductPriorPrice } from '@app/components/product/prior-price';
import { ProductRating } from '@app/components/product/rating';
import { ProductReviewsOrigin } from '@app/components/product/reviews/origin';
import { ProductSafety } from '@app/components/product/safety';
import { ShareLinks } from '@app/components/share/links';
import { StorefrontProductDetail as ProductDetail } from '@app/components/storefront/product-detail';
import { WebsideButtonProductAddToCart } from '@app/components/variants/webside/button/product/add-to-cart';
import { WebsideButtonProductAddToFavourite } from '@app/components/variants/webside/button/product/add-to-favourite';
import { WebsideLoyaltyPointsBadge } from '@app/components/variants/webside/loyalty/points-badge';
import { WebsidePageSectionProductReviews as ProductReviewsBand } from '@app/components/variants/webside/page-section/product-reviews';
import { WebsidePageSectionProductSuggestions as ProductSuggestionsBand } from '@app/components/variants/webside/page-section/product-suggestions';
import { WebsidePageRecordTrail as RecordTrail } from '@app/components/variants/webside/page/record-trail';
import { WebsideProductAssurances } from '@app/components/variants/webside/product/assurances';
import { WebsideProductBand } from '@app/components/variants/webside/product/band';
import { WebsideProductDescriptionPanel } from '@app/components/variants/webside/product/description-panel';
import { WebsideProductGuestLoyaltyCTA } from '@app/components/variants/webside/product/guest-loyalty-cta';
import { WebsideProductImage } from '@app/components/variants/webside/product/image';
import { WebsideProductImages } from '@app/components/variants/webside/product/images';
import { WebsideProductNotifyMe } from '@app/components/variants/webside/product/notify-me';
import { WebsideProductOffers } from '@app/components/variants/webside/product/offers';
import { WebsideProductSpecificationsPanel } from '@app/components/variants/webside/product/specifications-panel';
import { WebsideProductSuggestionStrip } from '@app/components/variants/webside/product/suggestion-strip';
import { WebsideProductVariantSelector } from '@app/components/variants/webside/product/variant-selector';
import { WebsideShippingFreeShippingNotice } from '@app/components/variants/webside/shipping/free-shipping-notice';
import { WebsideStorefrontProductStandardPage as StandardPage } from '@app/components/variants/webside/storefront/product/standard-page';
import { useDispatchCutoff } from '@app/composables/use-dispatch-cutoff';
import { useProductPage } from '@app/composables/use-product-page';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useUrls } from '@app/composables/use-urls';
import type { ElementGroupProps } from '@app/utils/element-types';
import { lowStockLeft } from '@app/utils/stock';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './product-detail.i18n';

// One file for the whole page: the page and its other sections are asked for
// through this one, which every product page draws. As files of their own,
// what they share broke into 24 more requests and 22 kB more script a page.
// The standard page draws this file's own component, which the cycle allows:
// it names it in a `forwardRef`, read when the page renders, never while the
// files load.
export { ProductReviewsBand, ProductSuggestionsBand };

const FRAME_ATTRS = { class: 'mb-6 md:mb-36 md:pb-6' };

/** The page body every design shares, with this design's standard page and breadcrumb. */
@Component({
  selector: 'app-webside-product-page',
  imports: [ProductDetail],
  host: { 'data-host': '' },
  template: `
    <app-storefront-product-detail
      [productId]="productId()"
      [standardPage]="StandardPage"
      [recordTrail]="RecordTrail"
      [frameAttrs]="FRAME_ATTRS"
    />
  `,
})
export class ProductPage {
  readonly productId = input.required<string>();

  protected readonly StandardPage = StandardPage;
  protected readonly RecordTrail = RecordTrail;
  protected readonly FRAME_ATTRS = FRAME_ATTRS;
}

// Both sections open, and both in the HTML: the specifications are what
// search engines and the page's .md twin read, so a closed or unmounted
// panel would hide them.
const PRODUCT_SECTIONS_OPEN = ['description', 'specifications'];

/**
 * webside's drawing of the product page's anchor (`PAGE_ANCHORS`): everything
 * a shopper decides and buys with, none of it a setting. The product is the
 * page's (`useProductPage`).
 */
@Component({
  selector: 'app-webside-storefront-product-detail',
  imports: [
    LegalGuaranteeReminder,
    PageSectionOpenSlot,
    ProductPricePerUnit,
    ProductPriceTrendDialog,
    ProductPriorPrice,
    ProductRating,
    ProductReviewsOrigin,
    ProductSafety,
    ShareLinks,
    UiAccordion,
    UiAttrs,
    UiBadge,
    UiButton,
    UiIcon,
    UiInputNumber,
    UiSeparator,
    UiSkeleton,
    UiSlot,
    WebsideButtonProductAddToCart,
    WebsideButtonProductAddToFavourite,
    WebsideLoyaltyPointsBadge,
    WebsideProductAssurances,
    WebsideProductBand,
    WebsideProductDescriptionPanel,
    WebsideProductGuestLoyaltyCTA,
    WebsideProductImage,
    WebsideProductImages,
    WebsideProductNotifyMe,
    WebsideProductOffers,
    WebsideProductSpecificationsPanel,
    WebsideProductSuggestionStrip,
    WebsideProductVariantSelector,
    WebsideShippingFreeShippingNotice,
  ],
  host: { 'data-host': '' },
  templateUrl: './product-detail.html',
})
export class WebsideStorefrontProductDetail {
  /** The open slot under the promises (`product_main`'s `static`): the elements a merchant added. */
  readonly extras = input<ElementGroupProps>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();

  protected readonly PRODUCT_SECTIONS_OPEN = PRODUCT_SECTIONS_OPEN;

  // Show the sticky buy bar whenever the page's buy row is outside the
  // viewport (below the fold at load on a phone, or scrolled past above).
  // The tab bar covers the viewport's bottom edge, so a buy row under it is
  // outside too: the root ends at the tab bar's top, `--dock-floor`
  // (src/styles/main.css), measured on a probe because `rootMargin`
  // takes no `calc()`.
  // `initialValue: true` keeps SSR and desktop's first paint free of a
  // flash before IntersectionObserver reports the real visibility.
  private readonly buyRowRef = viewChild<ElementRef<HTMLElement>>('buyRowRef');
  private readonly buyRow = computed(() => this.buyRowRef()?.nativeElement);
  private readonly dockFloorRef = viewChild<ElementRef<HTMLElement>>('dockFloorRef');
  private readonly dockFloor = computed(() => this.dockFloorRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/ProductDetail', MESSAGES);

  // A browse-only store takes no orders: no quantity, no add-to-cart, no
  // sticky buy bar. Prices and product info stay.
  protected readonly cartEnabled = useStoreFeature('cart');

  private readonly stickyAddToCartPreferred = useStorePreference('stickyAddToCart');
  protected readonly stickyAddToCartEnabled = computed(() => this.cartEnabled() && this.stickyAddToCartPreferred());
  protected readonly productAlertsEnabled = useStoreFeature('productAlerts');
  protected readonly suggestionsEnabled = useStoreFeature('productSuggestions');
  protected readonly priceHistoryEnabled = useStoreFeature('priceHistory');

  // The price trend dialog mounts on the first open, and only then asks
  // for the history.
  protected readonly priceTrend = reactiveState({ mounted: false, open: false });

  protected readonly userSession = useUserSession();
  private readonly toast = useToast();
  private readonly localePath = useLocalePath();
  private readonly urls = useUrls();
  protected readonly selectorQuantity = signal(1);
  private readonly elementSize = useElementSize(this.dockFloor, undefined, { box: 'border-box' });

  private readonly buyRowVisible = useElementVisibility(this.buyRow, {
    initialValue: true,
    rootMargin: () => `0px 0px -${this.elementSize.height()}px 0px`,
  });

  protected readonly showStickyAddToCart = computed(() => !this.buyRowVisible());
  protected readonly productPage = useProductPage();
  protected readonly dispatchCutoff = useDispatchCutoff(() => this.productPage.productStock() > 0);

  protected readonly formatProductPrice = (price?: number) => {
    return this.i18n.n(price || 0, 'currency');
  };

  protected readonly incrementQuantity = () => {
    if (this.selectorQuantity() < this.productPage.productStock()) {
      this.selectorQuantity.update((n) => n + 1);
    } else {
      this.toast.add({
        title: this.i18n.t('max_quantity_reached'),
        color: 'error',
      });
    }
  };

  protected readonly decrementQuantity = () => {
    if (this.selectorQuantity() > 1) {
      this.selectorQuantity.update((n) => n - 1);
    }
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

  // Low stock is the product's own threshold (lowStockLeft), as on every
  // store; webside draws it as its badge, in the buy box and in the sticky
  // bar alike.
  protected readonly lowStockCount = computed(() =>
    this.productPage.product() ? lowStockLeft(this.productPage.product()!) : null,
  );

  protected readonly stockStatus = computed(() => {
    if (this.productPage.productStock() <= 0) {
      return { label: this.i18n.t('out_of_stock'), color: 'error', icon: 'i-heroicons-x-circle' } as {
        label: string;
        color: ButtonOptions['color'];
        icon: string;
      };
    }
    if (this.lowStockCount()) {
      return {
        label: this.i18n.t('low_stock', { count: this.lowStockCount()! }),
        color: 'warning',
        icon: 'i-heroicons-exclamation-triangle',
      } as { label: string; color: ButtonOptions['color']; icon: string };
    }
    return { label: this.i18n.t('in_stock'), color: 'success', icon: 'i-heroicons-check-circle' } as {
      label: string;
      color: ButtonOptions['color'];
      icon: string;
    };
  });

  protected readonly productAccordionItems = computed<AccordionItem[]>(() => [
    {
      label: this.i18n.t('description'),
      icon: 'i-heroicons-document-text',
      value: 'description',
    },
    {
      label: this.i18n.t('specifications'),
      icon: 'i-heroicons-cpu-chip',
      value: 'specifications',
    },
  ]);

  protected openPriceTrend() {
    this.priceTrend.mounted = true;
    this.priceTrend.open = true;
  }
}
