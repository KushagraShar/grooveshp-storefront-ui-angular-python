import { Component, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WithdrawalFlow } from '@app/components/withdrawal/flow';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './withdrawal.i18n';

@Component({
  selector: 'app-webside-storefront-withdrawal',
  imports: [UiAttrs, UiCard, UiLink, WebsidePageTitle, WithdrawalFlow],
  host: { 'data-host': '' },
  templateUrl: './withdrawal.html',
})
export class WebsideStorefrontWithdrawal {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Withdrawal', MESSAGES);
  protected readonly localePath = useLocalePath();

  // A store without customer accounts serves every order as a guest's: no
  // sign-in to point at.
  protected readonly customerAccounts = useStoreFeature('customerAccounts');

  // The withdrawal page's anchor (`usePageAnchor`): the function itself, on every store.
  // Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
  protected readonly pageAnchor = usePageAnchor();

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
    useHead({
      title: this.i18n.t('title'),
    });
  }
}
