import { Component, computed, input, model } from '@angular/core';
import { useApp } from '@core/app-context';
import { useId } from '@core/id';
import { inputsOf } from '@core/lifecycle';
import { writableComputed } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCheckboxGroup } from '@ui/checkbox-group/checkbox-group';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiInputRating } from '@ui/input-rating/input-rating';
import { UiInput } from '@ui/input/input';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiSelect } from '@ui/select/select';
import { UiTextarea } from '@ui/textarea/textarea';
import { PageSectionWords } from '@app/components/page-section/words';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { longestAnswer, storeFormBounds, storeFormFieldId, storeFormOptions } from '@app/utils/store-form';
import type { StoreFormValue } from '@app/utils/store-form';
import type { UiPart } from '@app/utils/ui-element';
import { MESSAGES } from './form-field.i18n';
import { PageSectionElementFormLegend } from './form-legend';

/** The browser's own parts of it: dark on a dark ground, a band's too, and no taller than a line of text. */
const PICKED = {
  base: 'dark:scheme-dark [&::-webkit-calendar-picker-indicator]:p-0 [&::-webkit-datetime-edit]:leading-5',
};

/** That it must be answered is a word here, not a star. */
const LEGEND = { legend: 'mb-2 after:hidden', label: 'wrap-anywhere', description: 'whitespace-pre-line text-toned' };

/** An answer that need not be given can be taken back: none is a choice of its own in a list. */
const NONE = '@none';

/**
 * One field of a store's form (`PageSection/Element/Form`), by its block type:
 * its words, the control, and under it what is wrong with the answer.
 *
 * A date and a time are the browser's own fields, not the UI library's: they open the
 * calendar and the clock a phone has, in the visitor's own way of writing them,
 * and take what is typed before the page is live. A question with its answers
 * in sight is a `fieldset` whose `legend` is the question.
 *
 * Every control comes with the form's own script, none with one of its own
 * (deferred): that one could arrive after the form is live and its button on, and
 * what was typed or picked meanwhile would show in the field and not be sent.
 *
 * A control is drawn with an empty `name` where it would add a hidden
 * native one beside it, unlabelled: the form is sent from its values.
 */
@Component({
  selector: 'app-page-section-element-form-field',
  imports: [
    PageSectionElementFormLegend,
    PageSectionWords,
    UiAttrs,
    UiButton,
    UiCheckbox,
    UiCheckboxGroup,
    UiFormField,
    UiInput,
    UiInputNumber,
    UiInputRating,
    UiRadioGroup,
    UiSelect,
    UiSlot,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './form-field.html',
})
export class PageSectionElementFormField {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart>();

  /** The form takes no answer, or is sending the one it has. */
  readonly closed = input.required<boolean>();

  /** The shop's day, once the page is live: it is cached for longer than a day may last. */
  readonly today = input<string>();

  readonly modelValue = model<StoreFormValue>();
  readonly rootClass = input<ClassValue>();

  protected readonly storeFormFieldId = storeFormFieldId;
  protected readonly PICKED = PICKED;
  protected readonly LEGEND = LEGEND;

  protected readonly i18n = useStoreI18n('components/PageSection/Element/FormField', MESSAGES);
  private readonly app = useApp();
  protected readonly mark = useBuilderMark();
  protected readonly labelId = useId();
  /** What the merchant set of the control. */
  protected readonly settings = computed(
    () =>
      this.part() as {
        type?: string;
        placeholder?: string;
        rows?: number;
        min?: number;
        max?: number;
        step?: number;
        length?: number;
      },
  );
  protected readonly name = computed(() => this.part().nodeId!);
  private readonly unnamed = () => this.app.$i18n.t('builder_canvas.unnamed');
  protected readonly label = computed(() => (this.part().label as string | undefined) || this.unnamed());
  protected readonly description = computed(() => this.part().description as string | undefined);
  protected readonly required = computed(() => this.part().required === true);
  protected readonly disabled = computed(() => this.closed() || this.part().disabled === true);

  /** The question is the `legend` of its answers, or the words of its own box. */
  protected readonly named = computed(() => !['radio_group', 'checkbox_group', 'checkbox'].includes(this.type()));

  protected readonly text = writableComputed({
    get: () => this.modelValue() as string | undefined,
    set: (next) => this.modelValue.set(next),
  });
  protected readonly number = writableComputed({
    get: () => this.modelValue() as number | null | undefined,
    set: (next) => this.modelValue.set(next),
  });
  protected readonly stars = writableComputed({
    get: () => this.number() ?? undefined,
    set: (next) => this.modelValue.set(next),
  });
  protected readonly several = writableComputed({
    get: () => (this.modelValue() ?? []) as string[],
    set: (next) => this.modelValue.set(next),
  });
  protected readonly ticked = writableComputed({
    get: () => this.modelValue() === true,
    set: (next) => this.modelValue.set(next),
  });

  /** What the browser fills the field with by itself: said by what the field is for. */
  protected readonly autocomplete = computed(
    () => (this.part().autocomplete ?? this.part().type) as string | undefined,
  );

  protected readonly longest = computed(() =>
    longestAnswer(inputsOf({ type: this.type, part: this.part, closed: this.closed, today: this.today })),
  );
  protected readonly bounds = computed(() => storeFormBounds(this.part(), this.today()));

  /** On the editor's preview one with no words yet is there too, to be picked. */
  private readonly onCanvas = useBuilderSurface() === 'canvas';

  protected readonly options = computed(() =>
    (this.onCanvas ? ((this.part().items ?? []) as UiPart[]) : storeFormOptions(this.part())).map(
      ({ nodeId, label, description, disabled }) => ({
        value: nodeId!,
        label: (label as string | undefined) || this.unnamed(),
        description: description as string | undefined,
        disabled: disabled === true,
      }),
    ),
  );

  protected readonly listed = computed(() =>
    this.required() || !this.text() ? this.options() : [{ value: NONE, label: this.i18n.t('none') }, ...this.options()],
  );
  protected readonly picked = writableComputed({
    get: () => this.text(),
    set: (next) => this.text.set(next === NONE ? undefined : next),
  });
}
