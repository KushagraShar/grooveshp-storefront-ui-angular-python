import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useColorMode } from '@core/color-mode';
import { useMounted } from '@core/lifecycle';
import { UiButton } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiSlot } from '../core/slot';
import { orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';

/** Changes a light page into a dark one and back. Both icons are in the page, so the right one shows from the start. */
@Component({
  selector: 'ui-color-mode-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiIcon, UiSlot],
  host: { 'data-host': '' },
  template: `
    <ui-button
      [color]="color()"
      [variant]="variant()"
      [size]="size()"
      [rootClass]="rootClass()"
      [rootAttrs]="{ 'aria-label': t(isDark() ? 'colorMode.switchToLight' : 'colorMode.switchToDark'), ...rootAttrs() }"
      [ui]="ui()"
      (click)="mode.preference.set(isDark() ? 'light' : 'dark')"
    >
      <ng-template uiSlot="leading" let-styles="ui">
        <ui-icon [name]="icons['dark']" [rootClass]="styles.leadingIcon({ class: [ui()?.['leadingIcon'], 'hidden dark:inline-block'] })" />
        <ui-icon [name]="icons['light']" [rootClass]="styles.leadingIcon({ class: [ui()?.['leadingIcon'], 'dark:hidden'] })" />
      </ng-template>
    </ui-button>
  `,
})
export class UiColorModeButton {
  protected readonly t = useLocale().t;
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly mode = useColorMode();
  private readonly mounted = useMounted();

  readonly color = input('neutral', { transform: orDefault('neutral') });
  readonly variant = input('ghost', { transform: orDefault('ghost') });
  readonly size = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  /** The server does not know, so the label is that of a light page until the browser takes over. */
  protected readonly isDark = computed(() => this.mounted() && this.mode.value() === 'dark');
}
