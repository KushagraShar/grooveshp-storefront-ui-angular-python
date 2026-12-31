import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, contentChildren, inject, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiBadge } from '../badge/badge';
import type { BadgeOptions } from '../badge/badge';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/pricing-plan';
import { PRICING_PLANS } from './pricing-plans-context';

export interface PricingPlanFeature {
  title: string;
  icon?: string;
}

/** What one plan costs and what it gives. The button that takes it is the `button` slot. */
@Component({
  selector: 'ui-pricing-plan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './pricing-plan.html',
})
export class UiPricingPlan {
  protected readonly Badge = UiBadge;
  protected readonly successIcon = useAppConfig().ui.icons.success;

  readonly as = input<AsValue>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly badge = input<string | BadgeOptions>();
  readonly billingCycle = input<string>();
  readonly billingPeriod = input<string>();
  readonly price = input<string>();
  readonly features = input<readonly (string | PricingPlanFeature)[]>();
  readonly tagline = input<string>();
  readonly terms = input<string>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly variant = input<string>();
  readonly highlight = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly badgeOptions = computed((): BadgeOptions | undefined => {
    const badge = this.badge();
    return typeof badge === 'string' ? (badge ? { label: badge } : undefined) : badge;
  });
  protected readonly points = computed(() => (this.features() ?? []).map(feature => (typeof feature === 'string' ? { title: feature, icon: undefined } : feature)));
  protected readonly hasFooter = computed(() => {
    const { terms, button, tagline } = this.slots();
    return this.orientation() === 'horizontal' || [this.terms(), terms, button, this.tagline(), tagline].some(Boolean);
  });
  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'div' }));
  protected readonly attrs = computed(() => ({ 'data-slot': 'root', ...this.rootAttrs(), 'data-orientation': this.orientation() }));
  protected readonly styles = componentTheme('pricingPlan', theme, () => ({
    orientation: this.orientation(), variant: this.variant(), highlight: this.highlight(),
  }));

  constructor() {
    const remove = inject(PRICING_PLANS, { optional: true })?.add();
    if (remove) inject(DestroyRef).onDestroy(remove);
  }
}
