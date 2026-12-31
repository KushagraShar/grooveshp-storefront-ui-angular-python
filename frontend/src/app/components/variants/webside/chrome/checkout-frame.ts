import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { CookieSettingsButton } from '@app/components/cookie/settings-button';
import { StorefrontFramedPage } from '@app/components/storefront/framed-page';
import { WebsideMerchantIdentity } from '@app/components/variants/webside/merchant-identity';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { WithdrawalLink } from '@app/components/withdrawal-link';

/**
 * What webside draws around the checkout: its measure, the store's sections
 * below the page (`Storefront/FramedPage`) and, last on the page whatever the
 * store adds, the withdrawal's link, the cookie settings and who sells.
 */
@Component({
  selector: 'app-webside-chrome-checkout-frame',
  imports: [NgTemplateOutlet, CookieSettingsButton, StorefrontFramedPage, WebsideMerchantIdentity, WebsidePageWrapper, WithdrawalLink],
  host: { 'data-host': '' },
  templateUrl: './checkout-frame.html',
})
export class WebsideChromeCheckoutFrame {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
