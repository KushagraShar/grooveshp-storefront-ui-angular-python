import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { Account2FaWebAuthnList } from '@app/components/account/2fa/web-authn/list';
import { AccountEmailManage } from '@app/components/account/email-manage';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { AccountProvidersManage } from '@app/components/account/providers-manage';
import { AccountSection } from '@app/components/account/section';
import { AccountSecurityTwoStep } from '@app/components/account/security/two-step';
import { AccountSessionsManage } from '@app/components/account/sessions-manage';
import { useAccountSecurity } from '@app/composables/use-account-security';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './security.i18n';

/**
 * The account's Security page, as the boards draw it: two-step
 * verification at a glance, the passkeys, the password, the email
 * addresses, the signed-in devices and the connected social accounts —
 * each a section that changes itself in place or opens its own page.
 *
 * The routes of those sections (email, devices, connected accounts,
 * two-step, passkeys) show this page too (`variant-registry.ts`), and each
 * section carries an id a link can jump to. Webside draws the same page
 * in its own design (`WebsideStorefrontAccountSecurity`)
 * over the same `useAccountSecurity` reading.
 *
 * The second factors are read on the server too, so the page renders
 * them rather than "Off" until the app's idle refresh lands; a failed
 * read says so instead of reporting two-step verification off.
 */
@Component({
  selector: 'app-storefront-account-security',
  imports: [
    Account2FaWebAuthnList,
    AccountEmailManage,
    AccountLoadError,
    AccountPageHeader,
    AccountProvidersManage,
    AccountSection,
    AccountSecurityTwoStep,
    AccountSessionsManage,
    UiAttrs,
    UiButton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './security.html',
})
export class StorefrontAccountSecurity {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/Storefront/Account/Security', MESSAGES);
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
