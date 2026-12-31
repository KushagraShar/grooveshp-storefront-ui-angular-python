import { Component, input } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';

/**
 * The footer's entry to the withdrawal function (Directive 2011/83/EU art.
 * 11a): every design's footer draws it, on every page and every width,
 * whatever the store's menus hold, with the locked label. A design dresses
 * it through `class`.
 */
@Component({
  selector: 'app-withdrawal-link',
  imports: [UiLink],
  host: { 'data-host': '' },
  template: `
    <ui-link
      [to]="localePath('withdrawal')"
      [target]="target()"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
      >{{ i18n.t('withdrawal.entry') }}</ui-link
    >
  `,
})
export class WithdrawalLink {
  readonly target = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useI18n();
  protected readonly localePath = useLocalePath();
}
