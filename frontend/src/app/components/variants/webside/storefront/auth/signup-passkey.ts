import { Component, computed, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageCard } from '@ui/page-card/page-card';
import { WebsideAccountSignupPasskeyForm } from '@app/components/variants/webside/account/signup/passkey-form';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './signup-passkey.i18n';

@Component({
  selector: 'app-webside-storefront-auth-signup-passkey',
  imports: [
    UiAlert,
    UiBreadcrumb,
    UiContainer,
    UiIcon,
    UiPageCard,
    UiSlot,
    WebsideAccountSignupPasskeyForm,
    WebsidePageWrapper,
  ],
  host: { 'data-host': '' },
  templateUrl: './signup-passkey.html',
})
export class WebsideStorefrontAuthSignupPasskey {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/SignupPasskey', MESSAGES);
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  protected readonly device = useDevice();

  protected readonly items = computed(() => [
    {
      to: this.localePath('index'),
      label: this.i18n.t('breadcrumb.items.index.label'),
      icon: this.i18n.t('breadcrumb.items.index.icon'),
    },
    {
      to: this.localePath(this.authLinks.authLink('account-signup')),
      label: this.i18n.t('breadcrumb.items.account-signup.label'),
      icon: this.i18n.t('breadcrumb.items.account-signup.icon'),
    },
    {
      to: this.localePath(this.authLinks.authLink('account-signup-passkey')),
      label: this.i18n.t('breadcrumb.items.account-signup-passkey.label'),
      icon: this.i18n.t('breadcrumb.items.account-signup-passkey.icon'),
      current: true,
    },
  ]);

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
    useHead({
      title: this.i18n.t('title'),
    });
  }
}
