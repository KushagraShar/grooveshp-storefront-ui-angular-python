import { InjectionToken } from '@angular/core';

/** The row of plans a plan stands in, which is laid out by how many there are. */
export interface PricingPlansContext {
  /** Counts one more plan, until what it returns is called. */
  add: () => () => void;
}
export const PRICING_PLANS = new InjectionToken<PricingPlansContext>('PRICING_PLANS');
