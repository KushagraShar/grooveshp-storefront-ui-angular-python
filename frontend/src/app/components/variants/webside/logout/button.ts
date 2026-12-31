import { Component, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useSignOut } from '@app/composables/use-sign-out';

@Component({
  selector: 'app-webside-logout-button',
  imports: [UiButton],
  host: { 'data-host': '' },
  template: `
    <ui-button
      [color]="'error'"
      [label]="i18n.t('logout')"
      [size]="size()"
      [variant]="variant()"
      [rootClass]="cx('text-error-700 dark:text-error-400', rootClass())"
      [rootAttrs]="{ ...rootAttrs(), 'aria-label': i18n.t('logout'), title: i18n.t('logout') }"
      (click)="signOut.signOut()"
    />
  `,
})
export class WebsideLogoutButton {
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('xl', {
    transform: orDefault<ButtonOptions['size']>('xl'),
  });
  readonly variant = input<ButtonOptions['variant'], ButtonOptions['variant'] | undefined>('subtle', {
    transform: orDefault<ButtonOptions['variant']>('subtle'),
  });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useI18n();
  protected readonly signOut = useSignOut();
}
