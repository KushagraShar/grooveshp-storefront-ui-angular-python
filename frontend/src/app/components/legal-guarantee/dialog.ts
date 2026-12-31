import { Component, computed, model } from '@angular/core';
import { useId } from '@core/id';
import { UiSlot } from '@ui/core/slot';
import { UiImage } from '@ui/image/image';
import { UiLink } from '@ui/link/link';
import { UiModal } from '@ui/modal/modal';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DIALOG_UI } from '@app/utils/dialog';
import { LEGAL_GUARANTEE_NOTICE_SIZE, LEGAL_GUARANTEE_NOTICES } from '@app/utils/legal-guarantee';
import { MESSAGES } from './dialog.i18n';

/**
 * The EU notice of the legal guarantee, opened by
 * `LegalGuaranteeReminder`.
 *
 * The notice is the Commission's own file, shown whole on its white ground in
 * both colour modes. An A4 page scaled to a phone is too small to read, so its
 * whole text follows as text, word for word.
 */
@Component({
  selector: 'app-legal-guarantee-dialog',
  imports: [UiImage, UiLink, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './dialog.html',
})
export class LegalGuaranteeDialog {
  readonly open = model.required<boolean>();

  protected readonly LEGAL_GUARANTEE_NOTICE_SIZE = LEGAL_GUARANTEE_NOTICE_SIZE;
  protected readonly DIALOG_UI = DIALOG_UI;

  protected readonly i18n = useStoreI18n('components/LegalGuarantee/Dialog', MESSAGES);
  protected readonly device = useDevice();
  protected readonly notice = computed(() => LEGAL_GUARANTEE_NOTICES[this.i18n.locale()]);
  protected readonly textHeadingId = useId();
}
