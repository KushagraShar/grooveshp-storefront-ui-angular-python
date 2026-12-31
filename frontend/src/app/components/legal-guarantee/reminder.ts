import { Component } from '@angular/core';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { LegalGuaranteeDialog } from './dialog';
import { MESSAGES } from './reminder.i18n';

/**
 * The reminder of the legal guarantee, before the order (Directive 2011/83/EU
 * art. 6(1)(l), art. 22a; ν. 2251/1994 art. 3β(1)(ιβ)): one line, on the
 * product page and above the order button, that opens the Commission's
 * notice. No store setting hides it and its words are locked
 * (`shared/constants/locked-texts.ts`); a store that takes no orders (the
 * `cart` feature off) shows nothing.
 *
 * One component for every design, painted with tokens. The dialog and the
 * notice's file are asked for on the first opening.
 */
@Component({
  selector: 'app-legal-guarantee-reminder',
  imports: [LegalGuaranteeDialog, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './reminder.html',
})
export class LegalGuaranteeReminder {
  protected readonly i18n = useStoreI18n('components/LegalGuarantee/Reminder', MESSAGES);
  protected readonly cartEnabled = useStoreFeature('cart');
  protected readonly dialog = reactiveState({ mounted: false, open: false });

  protected openNotice() {
    this.dialog.mounted = true;
    this.dialog.open = true;
  }
}
