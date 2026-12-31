import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { nextRender, onMounted, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { FormErrorWithId } from '@ui/core/form-field';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { shopDay } from '@shared/utils/shop-day';
import { PageSectionElement } from '@app/components/page-section/element';
import { PageSectionWords } from '@app/components/page-section/words';
import { onHydrated } from '@app/composables/on-hydrated';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useRecordingHold } from '@app/composables/use-recording-hold';
import { useStoreForm } from '@app/composables/use-store-form';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { FREE_LOOKS } from '@app/utils/element-types';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { isStoreFormField, storeFormFieldId } from '@app/utils/store-form';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementFormField } from './form-field';
import { MESSAGES } from './form.i18n';

/** Two beside each other share the rows of their words and of their boxes, so the boxes stand level whatever each one says above its own. */
const HALF = '@md:col-span-1 @md:row-span-2 @md:grid @md:grid-cols-1 @md:grid-rows-subgrid @md:gap-y-0';

@Component({
  selector: 'app-page-section-element-form',
  imports: [
    LinkTo,
    PageSectionElement,
    PageSectionElementFormField,
    PageSectionWords,
    UiAttrs,
    UiDynamic,
    UiForm,
    UiIcon,
  ],
  host: { 'data-host': '' },
  styleUrl: './form.css',
  templateUrl: './form.html',
})
export class PageSectionElementForm {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly isStoreFormField = isStoreFormField;
  protected readonly FREE_LOOKS = FREE_LOOKS;
  protected readonly UiButton = UiButton;
  protected readonly HALF = HALF;

  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly root = computed(() => this.rootRef()?.nativeElement);
  private readonly thanksRef = viewChild<ElementRef<HTMLElement>>('thanksRef');
  private readonly thanks = computed(() => this.thanksRef()?.nativeElement);
  private readonly form = viewChild<UiForm>('formRef');
  private readonly alertRef = viewChild<ElementRef<HTMLElement>>('alertRef');
  private readonly alert = computed(() => this.alertRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/Element/Form', MESSAGES);
    const localePath = useLocalePath();
    const route = useRoute();
    const mark = useBuilderMark();
    const { holdWhile } = useRecordingHold();
    const unread = () =>
      [...(this.root()?.querySelectorAll<HTMLInputElement>('input[type="date"], input[type="time"]') ?? [])]
        .filter(({ validity }) => validity.badInput)
        .map(({ name }) => name);
    const { key, questions, values, filled, trap, sending, sent, failure, check, refused, send } = useStoreForm(
      () => this.part(),
      { t, unread },
    );
    const live = signal(false);
    const today = signal<string | undefined>(undefined);
    onHydrated(() => {
      live.set(true);
      today.set(shopDay(new Date()));
    });
    useKeepTypedBeforeHydration(values());
    const touched = signal(false);
    holdWhile(() => (touched() || filled()) && !sent());
    /** For how long the store keeps an answer (GDPR art. 13): while its settings cannot be read, that the privacy policy says it. */
    const { values: settings } = useStoreSettings();
    const days = computed(() => settings()?.formAnswersRetentionDays);
    const closed = computed(() => this.part()?.disabled === true);
    const button = computed(() => this.part()?.submitButton as UiPart | undefined);
    const buttonWords = computed(() => button()?.label as string | undefined);
    const purpose = computed(() => this.part()?.purpose as string | undefined);
    /** What the store chose of the button's look, over the form's. */
    const look = computed(() => {
      const { color, variant, size, icon, trailingIcon, block } = (button() ?? {}) as ButtonElementProps & {
        trailingIcon?: string;
        block?: boolean;
      };
      return {
        color: color ?? FREE_LOOKS.button.color,
        variant: variant ?? FREE_LOOKS.button.variant,
        size: size ?? FREE_LOOKS.button.size,
        icon,
        trailingIcon,
        block,
      };
    });
    /** The UI library has no element for a question with its answers in sight: the field it is drawn in is it. */
    function goToFirst({ errors }: { errors: readonly FormErrorWithId[] }) {
      scrollToFirstFormError({
        errors: errors.map((error) => ({ ...error, id: error.id ?? storeFormFieldId(error.name ?? '') })),
      });
    }
    /** What Django said of the fields, at each: also where the window was closed when it came. */
    const sayRefused = () => {
      const errors = refused();
      if (errors.length === 0 || !this.form()) return false;
      this.form()!.setErrors(errors);
      return true;
    };
    onMounted(sayRefused);
    watch(
      sending,
      (now) => {
        if (!now) sayRefused();
      },
      { flush: 'post' },
    );
    // Another page's form in the same place starts as it was left there: it is drawn anew by its key, and says what it was refused for.
    watch(key, () => nextRender(sayRefused));
    const submit = async () => {
      const { path } = route;
      await send();
      await nextRender();
      // A visitor who has gone on to another page is not taken back from it to a form at its foot.
      if (route.path !== path) return;
      if (sent()) this.thanks()?.focus();
      else if (sayRefused() && this.form()) {
        await nextRender();
        goToFirst({ errors: this.form()!.getErrors?.() ?? [] });
      } else if (failure()) this.alert()?.focus();
    };
    /** How long the answers are kept. */
    const keptFor = computed(() =>
      days() === undefined
        ? t('kept_unknown')
        : days()! === 0
          ? t('kept_always')
          : t('kept', { days: days()! }, days()!),
    );
    return {
      t,
      localePath,
      mark,
      key,
      questions,
      values,
      trap,
      sending,
      sent,
      failure,
      check,
      live,
      today,
      touched,
      closed,
      button,
      buttonWords,
      purpose,
      look,
      goToFirst,
      submit,
      keptFor,
    };
  });
}
