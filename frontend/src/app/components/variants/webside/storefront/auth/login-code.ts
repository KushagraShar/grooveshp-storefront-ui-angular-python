import { Component, computed, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageCard } from '@ui/page-card/page-card';
import { WebsideAccountLoginCodeForm } from '@app/components/variants/webside/account/login/code/form';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './login-code.i18n';

@Component({
  selector: 'app-webside-storefront-auth-login-code',
  imports: [UiAlert, UiBreadcrumb, UiContainer, UiIcon, UiPageCard, WebsideAccountLoginCodeForm, WebsidePageWrapper],
  host: { 'data-host': '' },
  templateUrl: './login-code.html',
})
export class WebsideStorefrontAuthLoginCode {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/LoginCode', MESSAGES);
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
      to: this.localePath(this.authLinks.authLink('account-login')),
      label: this.i18n.t('breadcrumb.items.account-login.label'),
      icon: this.i18n.t('breadcrumb.items.account-login.icon'),
    },
    {
      to: this.localePath(this.authLinks.authLink('account-login-code')),
      label: this.i18n.t('breadcrumb.items.account-login-code.label'),
      icon: this.i18n.t('breadcrumb.items.account-login-code.icon'),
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
