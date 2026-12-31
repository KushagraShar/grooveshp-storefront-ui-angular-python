import { Component, computed, input, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageCard } from '@ui/page-card/page-card';
import { WebsideAccountLoginCodeConfirmForm } from '@app/components/variants/webside/account/login/code/confirm-form';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './login-code-confirm.i18n';

@Component({
  selector: 'app-webside-storefront-auth-login-code-confirm',
  imports: [
    UiAlert,
    UiBreadcrumb,
    UiContainer,
    UiIcon,
    UiPageCard,
    WebsideAccountLoginCodeConfirmForm,
    WebsidePageWrapper,
  ],
  host: { 'data-host': '' },
  templateUrl: './login-code-confirm.html',
})
export class WebsideStorefrontAuthLoginCodeConfirm {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/LoginCodeConfirm', MESSAGES);
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  protected readonly device = useDevice();
  protected readonly limited = signal(false);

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
    },
    {
      to: this.localePath(this.authLinks.authLink('account-login-code-confirm')),
      label: this.i18n.t('breadcrumb.items.account-login-code-confirm.label'),
      icon: this.i18n.t('breadcrumb.items.account-login-code-confirm.icon'),
      current: true,
    },
  ]);
}
