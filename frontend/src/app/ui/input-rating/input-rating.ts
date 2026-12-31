import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { useLocale } from '../core/locale';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/input-rating';

/** A number of stars, or of another icon: to read, or to give. For the keyboard and a screen reader it is a group of radios. */
@Component({
  selector: 'ui-input-rating',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiHiddenInput, UiIcon],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './input-rating.html',
})
export class UiInputRating {
  readonly id = input<string>();
  readonly name = input<string>();
  /** How many icons there are. */
  readonly length = input(5, { transform: orDefault(5) });
  /** The part of an icon that can be given: 1, or 0.5 for halves. */
  readonly step = input(1, { transform: orDefault(1) });
  readonly icon = input<string>();
  readonly emptyIcon = input<string>();
  readonly color = input<string>();
  readonly size = input<string>();
  readonly readonly = input<boolean>();
  readonly disabled = input<boolean>();
  readonly required = input<boolean>();
  /** A press on the rating that is given takes it back. */
  readonly clearable = input<boolean>();
  /** Shows the rating under the pointer before it is given. */
  readonly hoverable = input<boolean>();
  readonly modelValue = input<number>();
  readonly modelValueChange = output<number>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly locale = useLocale();
  protected readonly t = this.locale.t;
  private readonly icons = useAppConfig().ui.icons;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  protected readonly isOff = computed(() => this.field.disabled() || !!this.readonly());
  protected readonly fullIcon = computed(() => this.icon() ?? this.icons['star']!);

  protected readonly value = controlValue<number>(this.modelValue, this.modelValueChange, () => 0);
  protected readonly hovered = signal(0);
  protected readonly focused = signal<number | undefined>(undefined);
  /** The ratings each icon stands for: one, or one per part. */
  protected readonly items = computed(() => {
    const parts = Math.ceil(1 / this.step());
    return Array.from({ length: this.length() }, (_, before) =>
      Array.from({ length: parts }, (_, part) => Number((before + (part + 1) * this.step()).toFixed(2))));
  });
  /** The one radio that Tab leads to: the given rating, else the first. */
  protected readonly tabStop = computed(() => {
    const steps = this.items().flat();
    return steps.includes(this.value()) ? this.value() : steps[0];
  });

  protected readonly attrs = computed(() => ({ ...this.rootAttrs(), ...this.field.ariaAttrs() }));
  protected readonly styles = componentTheme('inputRating', theme, () => ({
    size: this.field.size(),
    color: this.field.color(),
    orientation: 'horizontal',
    readonly: !!this.readonly() && !this.field.disabled(),
    disabled: this.field.disabled(),
  }));

  protected isFilled(step: number): boolean {
    return step <= (this.hovered() || this.value());
  }

  /** A part of an icon is drawn only where the rating ends, or it would show through the whole one. */
  protected isShown(step: number): boolean {
    return step % 1 === 0 || step === this.hovered() || step === this.value() || step === this.focused();
  }

  protected hover(step: number): void {
    if (this.hoverable() && !this.isOff()) this.hovered.set(step);
  }

  protected rate(step: number): void {
    const isTakenBack = !!this.clearable() && step === this.value();
    if (isTakenBack) this.hovered.set(0);
    else if (step === this.value()) return;
    this.value.set(isTakenBack ? 0 : step);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }

  /** An arrow key moves the focus and gives the rating it comes to; Home and End only move it. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') event.preventDefault();
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const intent = focusIntent(event.key, 'horizontal', this.locale.dir());
    if (!intent) return;
    event.preventDefault();
    const radio = event.currentTarget as HTMLButtonElement;
    const radios = [...radio.closest('[role=radiogroup]')!.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    const target = focusTarget(radios, radio, intent);
    target?.focus();
    if (event.key.startsWith('Arrow')) target?.click();
  }
}
