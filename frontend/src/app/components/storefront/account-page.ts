import { Component } from '@angular/core';
import { useOnAccountOverview } from '@app/composables/use-account-navigation';
import { StorefrontFramedPage } from './framed-page';

/**
 * The page of the account the customer is on, inside the account's frame
 * (`Chrome/AccountShell`, each design's): the overview has a template of its own
 * (`account`), every other page the one they share (`account-page`).
 */
@Component({
  selector: 'app-storefront-account-page',
  imports: [StorefrontFramedPage],
  host: { 'data-host': '' },
  template: `
    <app-storefront-framed-page [template]="onOverview() ? 'account' : 'account-page'">
      <ng-content />
    </app-storefront-framed-page>
  `,
})
export class StorefrontAccountPage {
  protected readonly onOverview = useOnAccountOverview();
}
