import { Component, computed, input, signal } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiSlot } from '@ui/core/slot';
import type { DescribedApiError } from '@app/utils/api-error';

/**
 * A failure that blocks a step, shown in place until the shopper acts again
 * (checkout, payment): a toast times out, and a shopper who looked away
 * would not know why «Pay» did nothing. The reason is the server's; the
 * stable code and the request id sit behind «Λεπτομέρειες».
 */
@Component({
  selector: 'app-api-error-alert',
  imports: [UiAlert, UiButton, UiCollapsible, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './api-error-alert.html',
})
export class ApiErrorAlert {
  readonly error = input.required<DescribedApiError | null>();

  /** The headline; the generic error title otherwise. */
  readonly title = input<string>();

  protected readonly i18n = useI18n();
  protected readonly open = signal(false);

  protected readonly details = computed(() =>
    [
      this.error()?.code ? `${this.i18n.t('error.code_label')}: ${this.error()!.code!}` : '',
      this.error()?.requestId ? `${this.i18n.t('error.request_id_label')}: ${this.error()!.requestId!}` : '',
    ].filter(Boolean),
  );
}
