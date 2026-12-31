import { Component, input } from '@angular/core';
import { trustedHtml } from '@core/trusted-html';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

/**
 * The store's note for the order's pay way on the thank-you page, in every
 * design (`useCheckoutSuccess`'s `confirmationNote`): the rich text the
 * order confirmation emails print, sanitised.
 */
@Component({
  selector: 'app-checkout-pay-way-note',
  host: { 'data-host': '' },
  styleUrl: './pay-way-note.css',
  template: `
    <div
      class="pay-way-note rounded-lg border border-default bg-elevated/50 p-4 text-sm text-default"
      [class]="cx(rootClass())"
      [innerHTML]="trustedHtml(html())"
    ></div>
  `,
})
export class CheckoutPayWayNote {
  readonly html = input.required<string>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly trustedHtml = trustedHtml;
}
