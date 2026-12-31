import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { useNewsletterSignup } from '@app/composables/use-newsletter-signup';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { formatFieldErrors } from '@app/utils/error';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './newsletter.i18n';

@Component({
  selector: 'app-webside-footer-newsletter',
  imports: [UiAttrs, UiButton, UiCheckbox, UiForm, UiFormField, UiInput, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './newsletter.html',
})
export class WebsideFooterNewsletter {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;

  protected readonly state = asyncSetup(async () => {
    /**
     * The footer's newsletter band: the heading and pitch on the left half, the
     * form on the right, so on a desktop it sits on the same two-column split as
     * the footer's link columns. The same double opt-in as every other
     * newsletter form (`useNewsletterSignup`), drawn in the webside footer's own
     * palette.
     *
     * It carries an unticked consent box with the platform's consent sentence:
     * the subscription is stored with that sentence as its proof, so a form
     * without the box could not subscribe anyone lawfully. It renders nothing
     * when the store has the newsletter off or no default newsletter topic.
     */
    const { t } = useStoreI18n('components/variants/webside/Footer/Newsletter', MESSAGES);
    const localePath = useLocalePath();
    const pitchId = useId();
    const { available, consent, schema, state, submitting, outcome, failure, subscribe } = await useNewsletterSignup({
      source: 'footer',
      consentRequired: () => t('consent_required'),
    });
    const errorMessage = computed(() => {
      const value = failure();
      if (!value) return '';
      if (value.kind === 'rate_limited') return t('error.rate_limited');
      if (value.kind === 'fields') return formatFieldErrors(value.errors, t);
      return t('failed');
    });
    async function onSubmit(event: FormSubmitEvent<Parameters<typeof subscribe>[0]>) {
      await subscribe(event.data);
    }
    return { t, localePath, pitchId, available, consent, schema, state, submitting, outcome, errorMessage, onSubmit };
  });
}
