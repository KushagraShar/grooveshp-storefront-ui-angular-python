import { Component, computed } from '@angular/core';
import { UiCard } from '@ui/card/card';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { FEEDBACK_CATEGORIES, useFeedbackSubmit } from '@app/composables/use-feedback-submit';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { DynamicFormSchema } from '@app/types/form';
import { MESSAGES } from './feedback-form.i18n';

@Component({
  selector: 'app-webside-feedback-form',
  imports: [DynamicForm, UiCard],
  host: { 'data-host': '' },
  templateUrl: './feedback-form.html',
})
export class WebsideFeedbackForm {
  protected readonly i18n = useStoreI18n('components/variants/webside/FeedbackForm', MESSAGES);
  protected readonly feedbackSubmit = useFeedbackSubmit({ t: this.i18n.t });

  protected readonly formSchema = computed(
    () =>
      ({
        fields: [
          {
            label: this.i18n.t('rating'),
            name: 'rating',
            as: 'rating',
            rules: this.feedbackSubmit.schema.shape.rating,
            autocomplete: 'off',
            readonly: false,
            required: true,
            placeholder: '',
            type: 'number',
            color: 'warning',
            condition: () => true,
            disabledCondition: () => false,
          },
          {
            label: this.i18n.t('category.label'),
            name: 'category',
            as: 'select',
            rules: this.feedbackSubmit.schema.shape.category,
            autocomplete: 'off',
            readonly: false,
            required: false,
            placeholder: this.i18n.t('category.placeholder'),
            type: 'text',
            initialValue: 'general',
            ui: { root: 'w-full' },
            children: FEEDBACK_CATEGORIES.map((value) => ({
              tag: 'option',
              as: 'option',
              text: this.i18n.t(`category.${value}`),
              value,
            })),
            condition: () => true,
            disabledCondition: () => false,
          },
          {
            label: this.i18n.t('message'),
            name: 'message',
            as: 'textarea',
            rules: this.feedbackSubmit.schema.shape.message,
            autocomplete: 'off',
            readonly: false,
            required: true,
            placeholder: this.i18n.t('message_placeholder'),
            type: 'text',
            ui: { root: 'w-full' },
            condition: () => true,
            disabledCondition: () => false,
          },
          {
            label: this.i18n.t('name'),
            name: 'name',
            as: 'input',
            rules: this.feedbackSubmit.schema.shape.name,
            autocomplete: 'name',
            readonly: false,
            required: false,
            placeholder: this.i18n.t('name_placeholder'),
            type: 'text',
            ui: { root: 'w-full' },
            condition: () => true,
            disabledCondition: () => false,
          },
          {
            label: this.i18n.t('email.label'),
            name: 'email',
            as: 'input',
            rules: this.feedbackSubmit.schema.shape.email,
            autocomplete: 'email',
            readonly: false,
            required: false,
            placeholder: this.i18n.t('email.placeholder'),
            type: 'email',
            ui: { root: 'w-full' },
            condition: () => true,
            disabledCondition: () => false,
          },
        ],
      }) as const satisfies DynamicFormSchema,
  );

  protected async onSubmit(values: unknown) {
    await this.feedbackSubmit.send(values);
  }
}
