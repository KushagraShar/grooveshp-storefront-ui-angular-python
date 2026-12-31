import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, computed, inject, input, signal } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { PRICING_PLANS } from '../pricing-plan/pricing-plans-context';
import type { PricingPlansContext } from '../pricing-plan/pricing-plans-context';
import theme from '../theme/pricing-plans';

/** What the row is laid out for before a plan stands in it. */
const DEFAULT_COUNT = 3;

/** Plans side by side, a column each, or one under another. */
@Component({
  selector: 'ui-pricing-plans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  providers: [{ provide: PRICING_PLANS, useExisting: UiPricingPlans }],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })" [rootAttrs]="attrs()">
      @if (slotTemplates()?.['default']; as own) {
        <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletInjector]="injector" />
      } @else {
        <ng-content />
      }
    </ui-primitive>
  `,
})
export class UiPricingPlans implements PricingPlansContext {
  readonly as = input<ElementTag>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** The content of one drawn from code (`UiDynamic`), which has no tags to put it between, by the name `default`. */
  readonly slotTemplates = input<SlotMap>();

  /** A template finds what is provided where it was written: the plans of one handed over are to find this. */
  protected readonly injector = inject(Injector);
  private readonly count = signal(0);

  protected readonly attrs = computed(() => ({
    'data-orientation': this.orientation(),
    'style': `--count: ${this.count() || DEFAULT_COUNT}`,
    ...this.rootAttrs(),
  }));
  protected readonly styles = componentTheme('pricingPlans', theme, () => ({ orientation: this.orientation() }));

  add(): () => void {
    this.count.update(count => count + 1);
    return () => this.count.update(count => count - 1);
  }
}
