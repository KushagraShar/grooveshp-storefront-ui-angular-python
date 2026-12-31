import { Component, computed, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { PageSectionBand } from '@app/components/page-section/band';
import { WithdrawalFlow } from '@app/components/withdrawal/flow';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './withdrawal.i18n';

@Component({
  selector: 'app-storefront-withdrawal',
  imports: [PageSectionBand, UiLink, UiPrimitive, UiSlot, WithdrawalFlow],
  host: { 'data-host': '' },
  templateUrl: './withdrawal.html',
})
export class StorefrontWithdrawal {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Withdrawal', MESSAGES);
  protected readonly localePath = useLocalePath();

  // A store without customer accounts serves every order as a guest's: no
  // sign-in to point at.
  protected readonly customerAccounts = useStoreFeature('customerAccounts');

  // The withdrawal page's anchor (`usePageAnchor`): the function itself, on every store.
  // Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
  protected readonly pageAnchor = usePageAnchor();

  /** The surface opposite the band it follows, as Contact paints its own. */
  protected readonly surface = computed<'default' | 'muted'>(() =>
    this.pageAnchor.position() % 2 === 0 ? 'default' : 'muted',
  );

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
    useHead({
      title: this.i18n.t('title'),
    });
  }
}
