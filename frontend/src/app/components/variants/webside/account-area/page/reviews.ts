import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { StorefrontAccountReviews } from '@app/components/storefront/account/reviews';
import { WebsideAccountAreaPageWrapper } from './wrapper';

@Component({
  selector: 'app-webside-account-area-page-reviews',
  imports: [StorefrontAccountReviews, WebsideAccountAreaPageWrapper],
  host: { 'data-host': '' },
  template: `
    <app-webside-account-area-page-wrapper [rootClass]="rootClass()" [rootAttrs]="rootAttrs()">
      <app-storefront-account-reviews />
    </app-webside-account-area-page-wrapper>
  `,
})
export class WebsideAccountAreaPageReviews {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
