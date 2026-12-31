import { NgTemplateOutlet } from '@angular/common';
import { Component, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiLink } from '@ui/link/link';
import { UiModal } from '@ui/modal/modal';
import { UiSwitch } from '@ui/switch/switch';
import { useCookieConsent } from '@app/composables/use-cookie-consent';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { cookieGroups } from '@app/utils/cookie-groups';
import type { CookieGroup } from '@app/utils/cookie-groups';
import { DIALOG_UI } from '@app/utils/dialog';
import { MESSAGES } from './preferences.i18n';

/**
 * The cookie preferences: one row per group (`utils/cookie-groups.ts`) with
 * its switch, the necessary groups "always on" without one, and under every
 * row the providers of this store that its categories load. Switches only
 * change the working choice; nothing is decided until "Save choices",
 * "Reject all" or "Accept all" (the last two at equal weight): a switch
 * flipped and abandoned must not grant anything.
 *
 * A bottom sheet on a phone, a modal from `sm` up; one body and one set of
 * answers drawn in both.
 */
@Component({
  selector: 'app-cookie-preferences',
  imports: [NgTemplateOutlet, UiButton, UiDrawer, UiLink, UiModal, UiSlot, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './preferences.html',
})
export class CookiePreferences {
  protected readonly DIALOG_UI = DIALOG_UI;

  protected readonly i18n = useStoreI18n('components/Cookie/Preferences', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly tenantStore = useTenantStore();
  protected readonly device = useDevice();
  protected readonly cookieControl = useCookieControl();
  protected readonly cookieConsent = useCookieConsent();
  protected readonly groups = cookieGroups(this.cookieControl.moduleOptions.cookies);
  private readonly optionalIds = new Set(this.cookieControl.moduleOptions.cookies.optional.map((cookie) => cookie.id));

  // The working choice starts from the decision on record, group by group:
  // a group counts only when every category of it is on, which is what its
  // switch shows. A partial record (one ad category) must not survive "Save choices" under a switch that reads off. A
  // first visit has no record, so every optional group starts off.
  private readonly recorded = new Set(this.cookieControl.cookiesEnabledIds() ?? []);

  protected readonly chosen = signal(
    new Set(
      this.groups
        .filter((group) => !group.locked && group.ids.every((id) => this.recorded.has(id)))
        .flatMap((group) => group.ids)
        .filter((id) => this.optionalIds.has(id)),
    ),
  );

  protected readonly isOn = (group: CookieGroup) => group.locked || group.ids.every((id) => this.chosen().has(id));
  protected readonly label = (group: CookieGroup) =>
    group.cookie ? this.i18n.t(group.cookie.name) : this.i18n.t(`groups.${group.key}.label`);
  protected readonly description = (group: CookieGroup) =>
    group.cookie ? this.i18n.t(group.cookie.description ?? '') : this.i18n.t(`groups.${group.key}.description`);
  protected readonly providers = (group: CookieGroup) => this.tenantStore.servicesLoadedBy(group.ids).join(', ');

  protected toggle(group: CookieGroup, on: boolean) {
    const next = new Set(this.chosen());
    for (const id of group.ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    this.chosen.set(next);
  }

  protected close() {
    this.cookieControl.isModalActive.set(false);
  }

  protected decide(decision: () => void) {
    decision();
    this.close();
  }
}
