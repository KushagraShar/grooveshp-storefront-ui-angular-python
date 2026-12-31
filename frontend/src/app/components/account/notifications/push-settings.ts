import { Component, computed, signal } from '@angular/core';
import { useId } from '@core/id';
import { onMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSwitch } from '@ui/switch/switch';
import type { PushDevice } from '@shared/openapi/types.gen';
import { ShopTime } from '@app/components/shop-time';
import { useApiError } from '@app/composables/use-api-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebPush } from '@app/composables/use-web-push';
import { MESSAGES } from './push-settings.i18n';

/**
 * The store's notices on the customer's own devices, on the account's
 * Notifications page of every design: what is sent, a switch for this
 * browser, and the devices that get them. What the browser can do is
 * `useWebPush`'s; where it can do nothing, this draws nothing.
 */
@Component({
  selector: 'app-account-notifications-push-settings',
  imports: [ShopTime, UiBadge, UiButton, UiCard, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './push-settings.html',
})
export class AccountNotificationsPushSettings {
  protected readonly i18n = useStoreI18n('components/Account/Notifications/PushSettings', MESSAGES);
  protected readonly webPush = useWebPush();
  private readonly apiError = useApiError();
  protected readonly titleId = useId();
  protected readonly removing = signal<number | null>(null);
  protected readonly switchable = computed(
    () => this.webPush.state() === 'on' || this.webPush.state() === 'off' || this.webPush.state() === 'busy',
  );
  protected readonly nameOf = (device: PushDevice) => device.family || this.i18n.t('devices.unknown');

  constructor() {
    onMounted(() => {
      void this.webPush.sync();
    });
  }

  protected async toggle(on: boolean) {
    try {
      // `enable` asks the browser's question, so nothing is awaited before it.
      await (on ? this.webPush.enable() : this.webPush.disable());
    } catch (error) {
      this.apiError.notify('web-push:switch', error, { title: this.i18n.t(on ? 'error.enable' : 'error.disable') });
    }
    await this.webPush.loadDevices();
  }

  protected async removeDevice(device: PushDevice) {
    this.removing.set(device.id);
    try {
      await this.webPush.remove(device);
    } catch (error) {
      this.apiError.notify('web-push:remove', error, { title: this.i18n.t('error.remove') });
    } finally {
      this.removing.set(null);
    }
  }
}
