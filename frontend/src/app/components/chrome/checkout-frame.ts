import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { CheckoutLegalFooter } from '@app/components/checkout/legal-footer';
import { StorefrontFramedPage } from '@app/components/storefront/framed-page';

/**
 * What the default design draws around the checkout: its measure, the store's
 * sections below the page (`Storefront/FramedPage`) and, last on the page
 * whatever the store adds, the line with the withdrawal, the cookie settings and who sells.
 */
@Component({
  selector: 'app-chrome-checkout-frame',
  imports: [NgTemplateOutlet, CheckoutLegalFooter, StorefrontFramedPage, UiAttrs, UiContainer],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-1 flex-col" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <ui-container rootClass="flex w-full flex-1 flex-col gap-6 py-6 lg:gap-8 lg:py-8">
        <app-storefront-framed-page template="checkout">
          <ng-container [ngTemplateOutlet]="slotTemplates().default" />
        </app-storefront-framed-page>
      </ui-container>
      <app-checkout-legal-footer />
    </div>
  `,
})
export class ChromeCheckoutFrame {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
