import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import type { ChipOptions } from '../avatar/avatar';
import type { RootAttrs } from '../core/attrs';
import type { AsValue } from '../core/primitive';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';

/** An avatar with a picture for light pages and one for dark ones. Both are in the page, so the right one shows from the start. */
@Component({
  selector: 'ui-color-mode-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAvatar],
  host: { 'data-host': '' },
  template: `
    @for (mode of modes; track mode.class) {
      <ui-avatar
        [as]="this.as()"
        [src]="this[mode.picture]()"
        [alt]="alt()"
        [icon]="icon()"
        [text]="text()"
        [size]="size()"
        [color]="color()"
        [chip]="chip()"
        [ui]="ui()"
        [rootClass]="[rootClass(), mode.class]"
        [rootAttrs]="rootAttrs()"
      />
    }
  `,
})
export class UiColorModeAvatar {
  protected readonly modes = [{ picture: 'light', class: 'dark:hidden' }, { picture: 'dark', class: 'hidden dark:block' }] as const;

  readonly light = input.required<string | undefined>();
  readonly dark = input.required<string | undefined>();
  readonly as = input<AsValue>();
  readonly alt = input<string>();
  readonly icon = input<string>();
  readonly text = input<string>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly chip = input<boolean | ChipOptions>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
