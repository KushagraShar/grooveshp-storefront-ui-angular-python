import { Component, computed, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { AccountSignupReferralNote } from '@app/components/account/signup/referral-note';
import { WebsideAccountSignupForm } from '@app/components/variants/webside/account/signup/form';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWelcomeBonus } from '@app/composables/use-welcome-bonus';
import { MESSAGES } from './signup.i18n';

@Component({
  selector: 'app-webside-storefront-auth-signup',
  imports: [
    AccountSignupReferralNote,
    UiAlert,
    UiBreadcrumb,
    UiCard,
    WebsideAccountSignupForm,
    WebsidePageTitle,
    WebsidePageWrapper,
  ],
  host: { 'data-host': '' },
  templateUrl: './signup.html',
})
export class WebsideStorefrontAuthSignup {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/Signup', MESSAGES);
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  protected readonly device = useDevice();

  // The welcome bonus is promised only where the store gives one.
  protected readonly welcomeBonus = useWelcomeBonus();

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
