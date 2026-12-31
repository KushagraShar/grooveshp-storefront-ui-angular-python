import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useColorMode } from '@core/color-mode';
import type { ColorPreference } from '@core/color-mode';
import { useMounted } from '@core/lifecycle';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiSelectMenu } from '../select-menu/select-menu';

const PREFERENCES: readonly ColorPreference[] = ['system', 'light', 'dark'];

/** Lets the visitor choose a light page, a dark one, or what their system says. The server does not know the choice. */
@Component({
  selector: 'ui-color-mode-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiSelectMenu],
  host: { 'data-host': '' },
  template: `
    <ui-select-menu
      valueKey="value"
      [items]="items()"
      [modelValue]="preference()"
      [icon]="icons[preference()]"
      [searchInput]="false"
      [disabled]="!mounted()"
      [color]="color()"
      [variant]="variant()"
      [size]="size()"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
      [ui]="ui()"
      (modelValueChange)="mode.preference.set($event)"
    />
  `,
})
export class UiColorModeSelect {
  private readonly t = useLocale().t;
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly mode = useColorMode();
  protected readonly mounted = useMounted();

  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  protected readonly items = computed(() => PREFERENCES.map(value => ({ value, label: this.t(`colorMode.${value}`), icon: this.icons[value] })));
  protected readonly preference = computed(() => (this.mounted() ? this.mode.preference() : 'system'));
}
