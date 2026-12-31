import { Component, ElementRef, viewChild } from '@angular/core';
import type * as z from 'zod';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { cx } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiProgress } from '@ui/progress/progress';
import { UiTextarea } from '@ui/textarea/textarea';
import { formatAttachmentSize } from '@app/composables/use-contact-attachments';
import { useContactAttachmentsControl } from '@app/composables/use-contact-attachments-control';
import { useContactEnquiry } from '@app/composables/use-contact-enquiry';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './contact-form.i18n';

type Schema = z.output<ReturnType<typeof useContactEnquiry>['fields']>;

@Component({
  selector: 'app-webside-contact-form',
  imports: [UiButton, UiCard, UiForm, UiFormField, UiIcon, UiInput, UiProgress, UiTextarea],
  host: { 'data-host': '' },
  templateUrl: './contact-form.html',
})
export class WebsideContactForm {
  protected readonly cx = cx;
  protected readonly formatAttachmentSize = formatAttachmentSize;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  // The form's own copy (the attachment control's words) over the global
  // messages the rest of the form speaks.
  protected readonly i18n = useStoreI18n('components/variants/webside/ContactForm', MESSAGES);

  protected readonly filePicker = viewChild<ElementRef<HTMLInputElement>>('filePickerRef');
  protected readonly contactAttachmentsControl = useContactAttachmentsControl({
    t: this.i18n.t,
    filePicker: this.filePicker,
  });
  protected readonly contactEnquiry = useContactEnquiry({ t: this.i18n.t });

  protected readonly state = reactiveState<Partial<Schema>>({
    name: undefined,
    email: undefined,
    message: undefined,
  });

  constructor() {
    useKeepTypedBeforeHydration(this.state);
  }

  protected async onSubmit(event: FormSubmitEvent<Schema>) {
    if (!this.contactAttachmentsControl.readyToSend()) return;
    if (
      !(await this.contactEnquiry.send({
        ...event.data,
        attachmentIds: this.contactAttachmentsControl.attachmentIds(),
      }))
    )
      return;

    this.state.name = undefined;
    this.state.email = undefined;
    this.state.message = undefined;
    // The ids have been spent: each one is good for one enquiry.
    this.contactAttachmentsControl.attachments.reset();
  }
}
