import { booleanAttribute, Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { useProductAddToCart } from '@app/composables/use-product-add-to-cart';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CardProduct } from '@app/types/product';
import { MESSAGES } from './add-to-cart.i18n';

@Component({
  selector: 'app-button-product-add-to-cart',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './add-to-cart.html',
})
export class ButtonProductAddToCart {
  readonly product = input.required<CardProduct>();
  readonly quantity = input<number, number | undefined>(1, { transform: orDefault<number>(1) });
  readonly text = input.required<string>();

  // A square icon button with ``text`` as its accessible name — the
  // compact card in the suggestion strip, where a full-width labelled
  // button would crowd the tile. Same logic, toasts and disabled rules.
  readonly iconOnly = input(false, { transform: booleanAttribute });

  // The caller decides how big its own CTA is — a sticky bar's button
  // and a product page's are not the same size, and the component used
  // to hardcode `xl` and ignore what it was told.
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('lg', {
    transform: orDefault<ButtonOptions['size']>('lg'),
  });

  // How the button looks where it is placed. The product page's CTA is
  // the store's accent across the buy box; a product card's is an ink
  // "Add" pill on the photograph. Same logic, toasts and disabled rules.
  readonly color = input<ButtonOptions['color'], ButtonOptions['color'] | undefined>('secondary', {
    transform: orDefault<ButtonOptions['color']>('secondary'),
  });

  readonly icon = input<string, string | undefined>('i-heroicons-shopping-cart', {
    transform: orDefault<string>('i-heroicons-shopping-cart'),
  });

  // Whether the labelled button fills its container.
  readonly block = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  // A short visible label ("Add") when `text`, the accessible name,
  // would not fit; the name must contain the label (WCAG 2.5.3).
  readonly label = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly vm = setup(() => {
    // A browse-only store takes no orders: there is nothing to buy, so no
    // buying control renders (every add-to-cart button routes through here).
    const cartEnabled = useStoreFeature('cart');
    const { t } = useStoreI18n('components/Button/Product/AddToCart', MESSAGES);
    const { disabled, addToCart } = useProductAddToCart({ t, product: this.product, quantity: this.quantity });
    const visibleLabel = computed(() => {
      if (disabled()) {
        return t('unavailable');
      }
      return this.label() ?? this.text();
    });
    // A product that cannot be bought looks unavailable wherever the button
    // renders: neutral and subtle, never the store's accent or the ink pill,
    // at the disabled opacity. Its label stays readable: 7.1:1 in light,
    // 8.6:1 in dark, measured on the page.
    const buttonColor = computed<ButtonOptions['color']>(() => (disabled() ? 'neutral' : this.color()));
    const buttonVariant = computed<ButtonOptions['variant']>(() => (disabled() ? 'subtle' : 'solid'));
    return { cartEnabled, t, disabled, addToCart, visibleLabel, buttonColor, buttonVariant };
  });
}
