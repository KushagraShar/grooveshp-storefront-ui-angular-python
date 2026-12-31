import { Component, computed, input, signal } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import type { ClassValue } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebPush } from '@app/composables/use-web-push';
import { MESSAGES } from './success-push-offer.i18n';

/**
 * The thank-you page's one offer of notices to a signed-in buyer whose
 * browser has them off, below the order's own news. Closing it lasts as long
 * as the page does, and nothing is stored; a browser that refused is never
 * asked again (`useWebPush`).
 */
@Component({
  selector: 'app-checkout-success-push-offer',
  imports: [UiAlert],
  host: { 'data-host': '' },
  templateUrl: './success-push-offer.html',
})
export class CheckoutSuccessPushOffer {
  readonly rootClass = input<ClassValue>();

  protected readonly i18n = useStoreI18n('components/Checkout/SuccessPushOffer', MESSAGES);
  protected readonly webPush = useWebPush();
  private readonly apiError = useApiError();
  private readonly toast = useToast();
  protected readonly dismissed = signal(false);

  /** Keeps the offer up while its own press is under way. */
  private readonly pressed = signal(false);

  protected readonly shown = computed(
    () => !this.dismissed() && (this.webPush.state() === 'off' || (this.pressed() && this.webPush.state() === 'busy')),
  );

  constructor() {
    onMounted(() => {
      void this.webPush.refresh();
    });
  }

  protected readonly switchOn = async () => {
    this.pressed.set(true);
    try {
      await this.webPush.enable();
      if (this.webPush.state() === 'on') this.toast.add({ title: this.i18n.t('done'), color: 'success' });
    } catch (error) {
      this.apiError.notify('web-push:offer', error, { title: this.i18n.t('failed') });
    } finally {
      this.pressed.set(false);
    }
  };
}
