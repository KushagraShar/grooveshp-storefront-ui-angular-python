import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { AccountPageHeader } from '@app/components/account/page-header';
import { AccountSettingsForm } from '@app/components/account/settings-form';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './settings.i18n';

@Component({
  selector: 'app-storefront-account-settings',
  imports: [AccountPageHeader, AccountSettingsForm, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header [title]="i18n.t('title')" />
      <app-account-settings-form />
    </div>
  `,
})
export class StorefrontAccountSettings {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/Settings', MESSAGES);

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
