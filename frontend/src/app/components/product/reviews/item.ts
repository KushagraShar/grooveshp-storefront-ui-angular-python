import { Component, computed, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import type { ProductReview } from '@shared/openapi/types.gen';
import { ShopTime } from '@app/components/shop-time';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { reviewerName } from '@app/utils/reviewer';
import { resolveTranslated } from '@app/utils/translate';
import { ProductReviewsAnswer } from './answer';
import { MESSAGES } from './item.i18n';
import { ProductReviewsStars } from './stars';
import { ProductReviewsText } from './text';

/**
 * One review on the product page: its stars, who wrote it and when,
 * what they said, and the store's answer when it gave one.
 *
 * The reviewer is named by first name and initial, never in full: a
 * product page is public and the shopper wrote for the store, not for a
 * search index. The comment shows in the language it was written in
 * when the page's has none, marked with its `lang`.
 */
@Component({
  selector: 'app-product-reviews-item',
  imports: [ProductReviewsAnswer, ProductReviewsStars, ProductReviewsText, ShopTime, UiBadge],
  host: { 'data-host': '' },
  templateUrl: './item.html',
})
export class ProductReviewsItem {
  readonly review = input.required<ProductReview>();

  protected readonly i18n = useStoreI18n('components/Product/Reviews/Item', MESSAGES);
  private readonly tenantStore = useTenantStore();
  protected readonly author = computed(() => reviewerName(this.review().user) ?? this.i18n.t('anonymous'));

  protected readonly comment = computed(() =>
    resolveTranslated(this.review(), 'comment', this.i18n.locale(), [this.tenantStore.defaultLocale()]),
  );
}
