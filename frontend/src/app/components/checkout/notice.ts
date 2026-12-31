import { Component, input } from '@angular/core';
import { useId } from '@core/id';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';

/**
 * What the checkout, or a page of an order, shows in place of itself: an icon,
 * what is so, what it means, and in its slot the ways on. The words are the
 * caller's. Every design draws it.
 */
@Component({
  selector: 'app-checkout-notice',
  imports: [UiAttrs, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './notice.html',
})
export class CheckoutNotice {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly lead = input.required<string>();

  /** `h2` under a page that keeps its own title. */
  readonly heading = input<'h1' | 'h2', 'h1' | 'h2' | undefined>('h1', { transform: orDefault<'h1' | 'h2'>('h1') });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly titleId = useId();
}
