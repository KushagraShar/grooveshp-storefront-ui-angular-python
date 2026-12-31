import { Component, computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useRoute } from '@core/routing/router';
import { isSignUpRoute } from '@app/utils/route';
import { StorefrontFramedPage } from './framed-page';

/**
 * The page of the sign-in or the sign-up the visitor is on, inside the frame
 * each design has for them (`layouts/auth-split`, `layouts/auth`,
 * `Chrome/AuthFrame`): the pages that make an account share one template
 * (`sign-up`), every other one, to confirm it is the shopper included, the other
 * (`sign-in`).
 */
@Component({
  selector: 'app-storefront-auth-page',
  imports: [StorefrontFramedPage],
  host: { 'data-host': '' },
  template: `
    <app-storefront-framed-page [template]="signsUp() ? 'sign-up' : 'sign-in'">
      <ng-content />
    </app-storefront-framed-page>
  `,
})
export class StorefrontAuthPage {
  private readonly nuxtApp = useApp();
  private readonly route = useRoute();
  protected readonly signsUp = computed(() => isSignUpRoute(String(this.nuxtApp.$routeBaseName(this.route))));
}
