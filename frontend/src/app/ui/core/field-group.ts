import { InjectionToken, computed, inject } from '@angular/core';
import type { Signal, ValueProvider } from '@angular/core';

export type FieldGroupOrientation = 'horizontal' | 'vertical';

/** What the controls joined by a `UiFieldGroup` learn from it. */
export interface FieldGroupContext {
  readonly orientation: Signal<FieldGroupOrientation>;
  readonly size: Signal<string | undefined>;
}

export const FIELD_GROUP = new InjectionToken<FieldGroupContext | null>('ui field group');

/** For the `providers` of a component that stands in a group while what it opens (a list, a panel) does not. */
export const outsideFieldGroup: ValueProvider = { provide: FIELD_GROUP, useValue: null };

/**
 * The group a control stands in. Its corners follow `orientation`, and its size is the first of its own, the group's and
 * its form field's.
 */
export function useFieldGroup(): { orientation: Signal<FieldGroupOrientation | undefined>; size: Signal<string | undefined> } {
  // Not its own injector: there a control may have hidden the group from what it contains.
  const group = inject(FIELD_GROUP, { optional: true, skipSelf: true });
  return {
    orientation: computed(() => group?.orientation()),
    size: computed(() => group?.size()),
  };
}
