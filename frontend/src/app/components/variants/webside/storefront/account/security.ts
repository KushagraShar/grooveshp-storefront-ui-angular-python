import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAreaSection } from '@app/components/variants/webside/account-area/section';
import { WebsideAccount2FaWebAuthnList } from '@app/components/variants/webside/account/2fa/web-authn/list';
import { WebsideAccountAuthSettingsNavigation } from '@app/components/variants/webside/account/auth-settings-navigation';
import { WebsideAccountEmailManage } from '@app/components/variants/webside/account/email-manage';
import { WebsideAccountProvidersManage } from '@app/components/variants/webside/account/providers-manage';
import { WebsideAccountSecurityTwoStep } from '@app/components/variants/webside/account/security/two-step';
import { WebsideAccountSessionsManage } from '@app/components/variants/webside/account/sessions-manage';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useAccountSecurity } from '@app/composables/use-account-security';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './security.i18n';

/**
 * The account's Security page in webside's design: two-step verification
 * at a glance, the passkeys, the password, the email addresses, the
 * signed-in devices and the connected social accounts, each a card that
 * changes itself in place or opens its own page, beside the settings menu.
 *
 * Everything it knows comes from the default design's reading
 * (`useAccountSecurity`) and the composables its sections share, so a
 * rule changed there reaches this page. The routes of the sections
 * (email, devices, connected accounts, two-step, passkeys) show this
 * page too (`variant-registry.ts`), and each section carries an id a link
 * can jump to. The second factors are read before the page renders; a
 * failed read says so instead of reporting two-step verification off.
 */
@Component({
  selector: 'app-webside-storefront-account-security',
  imports: [
    UiAlert,
    UiButton,
    UiSlot,
    WebsideAccount2FaWebAuthnList,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAreaSection,
    WebsideAccountAuthSettingsNavigation,
    WebsideAccountEmailManage,
    WebsideAccountProvidersManage,
    WebsideAccountSecurityTwoStep,
    WebsideAccountSessionsManage,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './security.html',
})
export class WebsideStorefrontAccountSecurity {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/variants/webside/Storefront/Account/Security', MESSAGES);
    useHead({ title: () => t('title') });
    const localePath = useLocalePath();
    const { supportedFactors, supports, authenticators, activeFactors, hasCurrentPassword, load } =
      useAccountSecurity();
    await load();
    const twoStepSummary = computed(() =>
      activeFactors().length
        ? t('two_step.on', {
            factors: new Intl.ListFormat(locale(), { type: 'conjunction' }).format(
              activeFactors().map((factor) => t(`two_step.factors.${factor}`)),
            ),
          })
        : t('two_step.off'),
    );
    return { t, localePath, supportedFactors, supports, authenticators, hasCurrentPassword, load, twoStepSummary };
  });
}
