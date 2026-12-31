import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, signal, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useProductAddToCart } from '@app/composables/use-product-add-to-cart';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { ProductButtonAction } from '@app/utils/button-action';
import { MESSAGES } from './add-to-cart.i18n';

/**
 * A section's button that adds a product to the cart: the store's one way to
 * do it (`useProductAddToCart`), so the stock, the toast or the drawer and the
 * analytics are those of every buy button. It draws nothing itself
 * (`PageSection/Button`).
 */
@Component({
  selector: 'app-page-section-action-add-to-cart',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  templateUrl: './add-to-cart.html',
})
export class PageSectionActionAddToCart {
  readonly action = input.required<ProductButtonAction>();

  /** The merchant's words, or none. */
  readonly label = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/Action/AddToCart', MESSAGES);
    const { productName, disabled, addToCart } = useProductAddToCart({
      t,
      product: computed(() => this.action().product),
      quantity: signal(1),
    });
    const text = computed(() => (disabled() ? t('unavailable') : this.label() || t('label')));
    return { productName, disabled, addToCart, text };
  });
}
