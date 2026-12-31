import { Component, computed, ElementRef, viewChild } from '@angular/core';
import * as z from 'zod';
import { useLocalePath } from '@core/i18n';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { LinkTo } from '@ui/link/link-to';
import { UiProgress } from '@ui/progress/progress';
import { UiSelect } from '@ui/select/select';
import { UiTextarea } from '@ui/textarea/textarea';
import { formatAttachmentSize } from '@app/composables/use-contact-attachments';
import { useContactAttachmentsControl } from '@app/composables/use-contact-attachments-control';
import { useContactEnquiry } from '@app/composables/use-contact-enquiry';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './contact-form.i18n';

const TOPICS = ['order', 'product', 'delivery', 'account', 'other'] as const;

/**
 * The enquiry form: who is asking, what about, the message, optional
 * files, and the tick that lets us answer by email.
 *
 * The topic is one of a short, fixed list and goes to Django as the
 * enquiry's `subject` (the label, in the visitor's language, so the
 * inbox reads it as written). The consent tick is a courtesy of the
 * page: Django does not take it, so it is checked here and not sent.
 * Files go up one by one as they are picked (`useContactAttachments`)
 * and the enquiry only carries their ids.
 */
@Component({
  selector: 'app-contact-form',
  imports: [
    LinkTo,
    UiButton,
    UiCheckbox,
    UiForm,
    UiFormField,
    UiIcon,
    UiInput,
    UiProgress,
    UiSelect,
    UiSlot,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './contact-form.html',
})
export class ContactForm {
  protected readonly cx = cx;
  protected readonly formatAttachmentSize = formatAttachmentSize;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/ContactForm', MESSAGES);

  protected readonly localePath = useLocalePath();
  protected readonly filePicker = viewChild<ElementRef<HTMLInputElement>>('filePickerRef');
  protected readonly contactAttachmentsControl = useContactAttachmentsControl({
    t: this.i18n.t,
    filePicker: this.filePicker,
  });
  protected readonly contactEnquiry = useContactEnquiry({ t: this.i18n.t });
  protected readonly topicItems = computed(() =>
    TOPICS.map((value) => ({ value, label: this.i18n.t(`topics.${value}`) })),
  );

  protected readonly schema = this.contactEnquiry.fields.extend({
    topic: z.enum(TOPICS).optional(),

    consent: z
      .boolean({ error: () => this.i18n.t('consent_required') })
      .refine((value) => value, { error: this.i18n.t('consent_required') }),
  });

  protected readonly state = reactiveState<{
    name?: string;
    email?: string;
    topic?: (typeof TOPICS)[number];
    message?: string;
    consent?: boolean;
  }>({
    name: undefined,
    email: undefined,
    topic: undefined,
    message: undefined,
    consent: undefined,
  });

  constructor() {
    useKeepTypedBeforeHydration(this.state);
  }

  protected async onSubmit(event: FormSubmitEvent<z.output<typeof this.schema>>) {
    if (!this.contactAttachmentsControl.readyToSend()) return;
    const sent = await this.contactEnquiry.send({
      name: event.data.name,
      email: event.data.email,
      message: event.data.message,
      subject: event.data.topic ? this.i18n.t(`topics.${event.data.topic}`) : undefined,
      // Ids of files already uploaded and not yet claimed.
      attachmentIds: this.contactAttachmentsControl.attachmentIds(),
    });
    if (!sent) return;

    this.state.name = undefined;
    this.state.email = undefined;
    this.state.topic = undefined;
    this.state.message = undefined;
    this.state.consent = undefined;
    // The ids have been spent: each one is good for one enquiry.
    this.contactAttachmentsControl.attachments.reset();
  }
}
