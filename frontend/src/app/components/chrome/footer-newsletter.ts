import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { useNewsletterSignup } from '@app/composables/use-newsletter-signup';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { formatFieldErrors } from '@app/utils/error';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './footer-newsletter.i18n';

/**
 * The footer's newsletter card: the same double opt-in signup as the
 * newsletter band (`useNewsletterSignup`), set as a card on the ground.
 *
 * It carries the consent box the band does. The design draws the card
 * without one, but the subscription is stored with the consent sentence
 * the box shows as its proof, so a form without it could not subscribe
 * anyone lawfully.
 */
@Component({
  selector: 'app-chrome-footer-newsletter',
  imports: [UiButton, UiCheckbox, UiForm, UiFormField, UiInput, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './footer-newsletter.html',
})
export class ChromeFooterNewsletter {
  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Chrome/FooterNewsletter', MESSAGES);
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
