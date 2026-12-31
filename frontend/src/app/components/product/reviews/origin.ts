import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './origin.i18n';

/**
 * Whether and how reviews come from people who bought the product (Directive
 * 2005/29/EC art. 7(6); ν. 2251/1994 art. 9ε(6)): every published review was
 * approved by the store, and only the badged ones are from a buyer
 * (`isVerifiedPurchase`). Under the heading of the reviews, and beside the
 * stars of a product page that shows no reviews. The sentence is locked
 * (`shared/constants/locked-texts.ts`).
 */
@Component({
  selector: 'app-product-reviews-origin',
  host: { 'data-host': '' },
  template: `
    <p class="text-sm text-toned" [class]="cx(rootClass())" data-testid="review-origin">{{ i18n.t('origin') }}</p>
  `,
})
export class ProductReviewsOrigin {
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Product/Reviews/Origin', MESSAGES);
}
