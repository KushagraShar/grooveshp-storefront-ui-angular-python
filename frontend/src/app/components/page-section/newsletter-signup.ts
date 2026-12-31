import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { useBandFlow } from '@app/composables/use-band-flow';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useNewsletterSignup } from '@app/composables/use-newsletter-signup';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { BAND_MUTED } from '@app/utils/band-ground';
import { formatFieldErrors } from '@app/utils/error';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { PageSectionBand } from './band';
import { MESSAGES } from './newsletter-signup.i18n';

/**
 * The newsletter band: an email form for the newsletter it names
 * (`topic`), else the store's default newsletter topic, open to everyone —
 * signed in or not. A band whose newsletter cannot take sign-ups (gone,
 * inactive, no newsletter, or the store has no default) draws nothing. The signup itself — the
 * double opt-in, the consent sentence, when a form may be offered — is
 * `useNewsletterSignup`, shared with the footer's form.
 *
 * Laid out as a STATEMENT — the promise on the left, the one action on
 * the right — like `cta_banner`, so the two conversion bands read as
 * the same kind of thing and neither is a centred icon over a heading.
 *
 * A page that draws the band draws no second form: `data-newsletter-section`
 * hides the footer's (`main.css`, "One newsletter form a page").
 */
@Component({
  selector: 'app-page-section-newsletter-signup',
  imports: [
    PageSectionBand,
    UiAttrs,
    UiButton,
    UiCheckbox,
    UiContainer,
    UiForm,
    UiFormField,
    UiIcon,
    UiInput,
    UiLink,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './newsletter-signup.html',
})
export class PageSectionNewsletterSignup {
  readonly heading = input<string>();
  readonly description = input<string>();
  readonly placeholder = input<string>();
  readonly buttonText = input<string>();
  readonly surface = input<'default' | 'muted', 'default' | 'muted' | undefined>('muted', {
    transform: orDefault<'default' | 'muted'>('muted'),
  });

  /**
   * The heading's colour: the theme's heading colour, or its accent (the
   * token the hero's accent line paints with). The heading is large text
   * (24px and up), so AA asks 3:1: the theme's contrast rules check the
   * accent against that on both grounds in both designs
   * (`themeContrastRulesFor`: `accent-light` / `accent-dark` on the page,
   * `accent-muted-light` / `accent-muted-dark` on the muted ground). They
   * are warnings: the theme panel lists a failing one with a Fix, and
   * nothing stops or flags a publish for it.
   */
  readonly headingColor = input<'accent'>();

  /** `bold`: the bold look, drawn by this component's first branch with the same texts and form. */
  readonly look = input<'bold'>();

  /** The newsletter (a subscription topic id) the form signs visitors up to; left out, the store's default. */
  readonly topic = input<number>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly BAND_MUTED = BAND_MUTED;
  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/PageSection/NewsletterSignup', MESSAGES);
    const mark = useBuilderMark();
    const localePath = useLocalePath();
    const { available, consent, schema, state, submitting, outcome, failure, subscribe } = await useNewsletterSignup({
      source: 'band',
      consentRequired: () => t('consent_required'),
      topic: () => this.topic(),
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
    /** The bold look laid out `open` by its shell (`useBandFlow`): it keeps 88px from the band above, so its upper rule is the edge of its own ground and stays. */
    const openFlow = scope(() => useBandFlow() === 'open');
    return {
      t,
      mark,
      localePath,
      available,
      consent,
      schema,
      state,
      submitting,
      outcome,
      errorMessage,
      onSubmit,
      openFlow,
    };
  });
}
