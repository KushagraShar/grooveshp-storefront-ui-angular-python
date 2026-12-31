import { Component, computed, contentChildren, input, output, viewChild } from '@angular/core';
import { useI18n } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { UiOverrides } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiStepper } from '@ui/stepper/stepper';
import type { StepperItem } from '@ui/stepper/stepper';
import { ENGLISH_STEP_HIDDEN } from '@app/utils/ui-element';

/**
 * The steps of a flow, wherever one is drawn: `ui-stepper`, which says to a
 * screen reader which step is open in the page's language, with the step's
 * name. The stepper's own line is in English with no way to translate it, so
 * it is kept from being read. The page builder's steps say it the same way
 * (`useElementItems`).
 *
 * Its slots are `title` and `content`, each given the step as `item`.
 */
@Component({
  selector: 'app-steps',
  imports: [UiStepper],
  host: { 'data-host': '' },
  templateUrl: './steps.html',
})
export class Steps<T extends StepperItem> {
  readonly items = input.required<readonly T[]>();

  /** The open one: its place, or its `value`. */
  readonly modelValue = input<string | number>();

  readonly modelValueChange = output<string | number | undefined>();

  readonly size = input<string>();
  readonly color = input<string>();
  readonly orientation = input<'horizontal' | 'vertical'>();
  readonly linear = input<boolean>();
  readonly disabled = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly ENGLISH_STEP_HIDDEN = ENGLISH_STEP_HIDDEN;
  protected readonly cx = cx;

  private readonly i18n = useI18n();
  private readonly stepper = viewChild(UiStepper);

  private readonly open = computed(() => {
    const value = this.modelValue();
    return typeof value === 'string' ? this.items().findIndex((item) => item.value === value) : (value ?? 0);
  });
  protected readonly said = computed(() => {
    const item = this.items()[this.open()];
    return item
      ? this.i18n.t('elements.step', { step: this.open() + 1, total: this.items().length, name: item.title ?? '' })
      : '';
  });

  next(): void {
    this.stepper()?.next();
  }

  prev(): void {
    this.stepper()?.prev();
  }

  get hasNext(): boolean {
    return this.stepper()?.hasNext() ?? false;
  }

  get hasPrev(): boolean {
    return this.stepper()?.hasPrev() ?? false;
  }
}
