import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { ReferenceUnitEnum } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './price-per-unit.i18n';

// Hidden from the eye, and in the flow: out of it (`absolute`), it would leave
// a carousel that clips its slides and let the page scroll sideways. `me-0`:
// its 1px box and the one margin left add nothing to the line.
const SAID = 'sr-only static! me-0! inline-block';

/**
 * What a kilogram, a litre, a metre and so on of the product costs, beside
 * its price: «8,67 €/λίτρο». One component for every design.
 *
 * The law (Directive 98/6/EC; decision 91354/2017 art. 2Δ) wants it wherever
 * a price is offered, in bold and as large as the price: the caller gives it
 * the price's own classes, and `priorClass` those of the struck-through one.
 * A reduction shows both amounts (art. 78 par. 2). Django's
 * `docs/price-per-unit.md` quotes the rules. The line may break after the
 * slash and nowhere else, so it is never cut.
 *
 * A screen reader hears words in place of the signs: "8.67 euros per litre".
 */
@Component({
  selector: 'app-product-price-per-unit',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './price-per-unit.html',
})
export class ProductPricePerUnit {
  readonly amount = input.required<number>();

  /** The struck-through price for one unit, where that price is shown. */
  readonly priorAmount = input<number>();

  readonly per = input.required<ReferenceUnitEnum>();
  readonly priorClass = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly SAID = SAID;

  protected readonly i18n = useStoreI18n('components/Product/PricePerUnit', MESSAGES);
  protected readonly inWords = (amount: number) => this.i18n.n(amount, { key: 'currency', currencyDisplay: 'name' });
}
