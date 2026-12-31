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
  selector: 'app-webside-button-product-add-to-cart',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './add-to-cart.html',
})
export class WebsideButtonProductAddToCart {
  readonly product = input.required<CardProduct>();
  readonly quantity = input<number, number | undefined>(1, { transform: orDefault<number>(1) });
  readonly text = input.required<string>();

  // A square icon button with ``text`` as its accessible name — the
  // compact card in the suggestion strip, where a full-width labelled
  // button would crowd the tile. Same logic, toasts and disabled rules.
  readonly iconOnly = input(false, { transform: booleanAttribute });

  // The caller decides how big its own button is: a product card's,
  // the suggestion strip's square one and the sticky bar's differ.
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('xl', {
    transform: orDefault<ButtonOptions['size']>('xl'),
  });

  // A short visible label ("Στο καλάθι") when `text`, the accessible
  // name, says more ("Στο καλάθι: <product>"); the name must contain the
  // label (WCAG 2.5.3).
  readonly label = input<string>();

  // The icon before the label, as the bold product cards draw it; after it
  // everywhere else.
  readonly leadingIcon = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly vm = setup(() => {
    // A browse-only store takes no orders: there is nothing to buy, so no
    // buying control renders (every add-to-cart button routes through here).
    const cartEnabled = useStoreFeature('cart');
    const { t } = useStoreI18n('components/variants/webside/Button/Product/AddToCart', MESSAGES);
    const { disabled, addToCart } = useProductAddToCart({ t, product: this.product, quantity: this.quantity });
    const accessibleName = computed(() => {
      if (disabled()) {
        return t('unavailable');
      }
      return this.text();
    });
    const visibleLabel = computed(() => (disabled() ? t('unavailable') : (this.label() ?? this.text())));
    // A product that cannot be bought looks unavailable wherever the button
    // renders (card, buy box, sticky bar): neutral and subtle, never a solid
    // fill a phone reads as live, at the disabled opacity. Its label stays
    // readable: 4.7:1 in light, 7.3:1 in dark, measured on the page.
    const buttonColor = computed<ButtonOptions['color']>(() => (disabled() ? 'neutral' : 'secondary'));
    const buttonVariant = computed<ButtonOptions['variant']>(() => (disabled() ? 'subtle' : 'solid'));
    return { cartEnabled, t, disabled, addToCart, accessibleName, visibleLabel, buttonColor, buttonVariant };
  });
}
