import { Component, computed, input, output, signal } from '@angular/core';
import { setup } from '@core/lifecycle';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiSelect } from '@ui/select/select';
import type { ElementStyle, PartStyle, StyleScale } from '@shared/builder/nuxt-ui/style';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { BuilderSettingField } from '@app/utils/builder-settings-fields';
import { MESSAGES } from './style-field.i18n';

const UNSET = '@unset';

@Component({
  selector: 'app-builder-style-field',
  imports: [UiFormField, UiSelect],
  host: { 'data-host': '' },
  templateUrl: './style-field.html',
})
export class BuilderStyleField {
  readonly label = input.required<string>();
  readonly field = input.required<Extract<BuilderSettingField, { kind: 'style' }>>();
  readonly value = input.required<ElementStyle | undefined>();
  readonly disabled = input.required<boolean>();

  readonly update = output<ElementStyle | undefined>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly UNSET = UNSET;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Builder/StyleField', MESSAGES);
    const { stylePartLabel, styleScaleLabel, styleStepLabel } = useBuilderLabels();
    const part = signal(this.field().parts[0]!);
    const parts = computed(() =>
      this.field().parts.map((name) => ({
        label: this.value()?.[name] ? t('changed', { part: stylePartLabel(name) }) : stylePartLabel(name),
        value: name,
      })),
    );
    const scales = computed(() =>
      Object.entries(this.field().scales).map(([name, steps]) => ({
        name: name as StyleScale,
        label: styleScaleLabel(name),
        items: [
          { label: t('default'), value: UNSET },
          ...steps.map((step) => ({ label: styleStepLabel(name, step), value: step })),
        ],
      })),
    );
    /** `values` with `name` set to `value`, or without it. */
    function replaced<T>(
      values: Readonly<Record<string, T>> | undefined,
      name: string,
      value: T | undefined,
    ): Record<string, T> {
      const others = Object.entries(values ?? {}).filter(([key]) => key !== name);
      return Object.fromEntries(value === undefined ? others : [...others, [name, value]]);
    }
    /** The style with a step set on the part, or taken off it: a part with none left is taken out, and so is the style. */
    const set = (scale: StyleScale, step: string): void => {
      const steps: PartStyle = replaced(this.value()?.[part()], scale, step === UNSET ? undefined : step);
      const next: ElementStyle = replaced(this.value(), part(), Object.keys(steps).length > 0 ? steps : undefined);
      this.update.emit(Object.keys(next).length > 0 ? next : undefined);
    };
    return { t, part, parts, scales, set };
  });
}
