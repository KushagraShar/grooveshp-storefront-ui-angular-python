import { Component, computed, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { onClickOutside } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { UiTransition } from '@core/transition';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiChip } from '@ui/chip/chip';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useNotificationPresentation } from '@app/composables/use-notification-presentation';
import { useNotificationsBell } from '@app/composables/use-notifications-bell';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './notifications-bell.i18n';

@Component({
  selector: 'app-webside-user-notifications-bell',
  imports: [UiButton, UiCard, UiChip, UiIcon, UiTransition],
  host: { 'data-host': '' },
  styleUrl: './notifications-bell.css',
  templateUrl: './notifications-bell.html',
})
export class WebsideUserNotificationsBell {
  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;
  protected readonly String = String;

  private readonly toggleButtonRef = viewChild<ElementRef<HTMLButtonElement>>('toggleButtonRef');
  private readonly toggleButton = computed(() => this.toggleButtonRef()?.nativeElement);
  private readonly dropdownRef = viewChild<ElementRef<HTMLDivElement>>('dropdownRef');
  private readonly dropdown = computed(() => this.dropdownRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/variants/webside/User/NotificationsBell', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly notificationPresentation = useNotificationPresentation();
  protected readonly isDropdownVisible = signal(false);

  protected readonly notificationsBell = useNotificationsBell({
    close: () => {
      this.isDropdownVisible.set(false);
    },
  });

  protected readonly toggleDropdown = () => {
    this.isDropdownVisible.set(!this.isDropdownVisible());
  };

  constructor() {
    onClickOutside(
      this.dropdown,
      () => {
        this.isDropdownVisible.set(false);
      },
      {
        ignore: [this.toggleButton],
      },
    );
  }
}
