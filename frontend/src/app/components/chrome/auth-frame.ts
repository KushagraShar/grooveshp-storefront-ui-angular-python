import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { StorefrontAuthPage } from '@app/components/storefront/auth-page';
import type { SlotMap } from '@ui/core/slot';

/**
 * What a design draws around the sign-in, sign-up and re-authentication
 * pages inside the default layout. The platform draws nothing of its own
 * here (its Volt sign-in frame is the `auth-split` layout); a store with a
 * design of its own ships its frame as the `auth_frame` chrome variant,
 * the way it ships `account_shell` for the account area.
 */
@Component({
  selector: 'app-chrome-auth-frame',
  imports: [NgTemplateOutlet, StorefrontAuthPage],
  host: { 'data-host': '' },
  template: `
    <app-storefront-auth-page>
      <ng-container [ngTemplateOutlet]="slotTemplates().default" />
    </app-storefront-auth-page>
  `,
})
export class ChromeAuthFrame {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();
}
