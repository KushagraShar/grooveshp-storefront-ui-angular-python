import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { AccountPageHeader } from '@app/components/account/page-header';
import { AccountPasswordChangeForm } from '@app/components/account/password/change-form';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useAuthStore } from '@app/stores/auth';
import { MESSAGES } from './password-change.i18n';

/**
 * Change the password — or, on an account that signs in without one,
 * set it. The page names which (`hasCurrentPassword`), in its heading
 * and its browser tab alike.
 */
@Component({
  selector: 'app-storefront-account-password-change',
  imports: [AccountPageHeader, AccountPasswordChangeForm, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header
        [title]="title()"
        [lead]="authStore.hasCurrentPassword() ? i18n.t('change.lead') : i18n.t('set.lead')"
      />
      <div class="rounded-[1.25rem] bg-default p-5 ring ring-default sm:p-6">
        <app-account-password-change-form />
      </div>
    </div>
  `,
})
export class StorefrontAccountPasswordChange {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/PasswordChange', MESSAGES);
  protected readonly authStore = useAuthStore();
  protected readonly title = computed(() =>
    this.authStore.hasCurrentPassword() ? this.i18n.t('change.title') : this.i18n.t('set.title'),
  );

  constructor() {
    useHead({ title: this.title });
  }
}
