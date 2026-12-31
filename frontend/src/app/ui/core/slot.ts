import { Directive, TemplateRef, computed, inject, input } from '@angular/core';
import type { Signal } from '@angular/core';

/**
 * Marks a template as the content of a component's named slot:
 *
 * ```html
 * <ui-card>
 *   <ng-template uiSlot="header">Title</ng-template>
 *   Body
 * </ui-card>
 * ```
 * What the component hands to the slot arrives as template variables: `<ng-template uiSlot="item" let-item="item">`.
 */
@Directive({ selector: 'ng-template[uiSlot]' })
export class UiSlot {
  readonly name = input.required<string>({ alias: 'uiSlot' });
  readonly template = inject<TemplateRef<any>>(TemplateRef);
}

export type SlotMap = Readonly<Record<string, TemplateRef<any> | undefined>>;

/**
 * The slots a component was given, by name. `passed` are templates handed over as an input, which is how a
 * component created dynamically, or one that forwards its own slots, receives them.
 */
export function slotMap(declared: Signal<readonly UiSlot[]>, passed?: Signal<SlotMap | undefined>): Signal<SlotMap> {
  return computed(() => ({
    ...passed?.(),
    ...Object.fromEntries(declared().map(slot => [slot.name(), slot.template])),
  }));
}
