import { Component, input } from '@angular/core';
import type { FetchError } from '@core/http';
import { UiCard } from '@ui/card/card';
import { UiIcon } from '@ui/icon/icon';
import { useAuthPreviewMode } from '@app/composables/use-auth-preview-mode';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './error.i18n';

@Component({
  selector: 'app-webside-error',
  imports: [UiCard, UiIcon],
  host: { 'data-host': '' },
  template: `
    <ui-card rootClass="relative grid w-full place-content-center place-items-center place-self-center">
      <div class="flex items-center gap-2">
        <span class="text-lg font-semibold text-neutral-700 dark:text-neutral-200"
          >{{ i18n.t('error') }}
          @if (authPreviewMode.enabled()) {
            <span>({{ error()?.statusText }})</span>
          }
        </span>
        <ui-icon [name]="'i-heroicons-exclamation-circle'" rootClass="size-6 text-red-500" />
      </div>
    </ui-card>
  `,
})
export class WebsideError {
  readonly error = input<FetchError>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Error', MESSAGES);
  protected readonly authPreviewMode = useAuthPreviewMode();
}
