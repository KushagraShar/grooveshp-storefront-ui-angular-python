import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './prior-price.i18n';

/**
 * The struck-through reference price of an announced reduction, named as
 * what it is: the lowest price of the 30 days before the reduction began
 * (EU Omnibus rule). Only ever mounted for a product whose `priorPrice`
 * is set; `attrs` style the struck figure.
 */
@Component({
  selector: 'app-product-prior-price',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `
    <span class="inline-flex flex-wrap items-baseline gap-x-1.5">
      <s [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">{{ i18n.n(price(), 'currency') }}</s>
      <span class="text-xs text-muted">{{ i18n.t('label') }}</span>
    </span>
  `,
})
export class ProductPriorPrice {
  readonly price = input.required<number>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Product/PriorPrice', MESSAGES);
}
