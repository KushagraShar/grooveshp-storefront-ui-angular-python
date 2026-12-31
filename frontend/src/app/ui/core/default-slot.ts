import { computed, untracked } from '@angular/core';
import type { Signal, TemplateRef } from '@angular/core';
import type { SlotMap } from './slot';

/** Whether something stands between a component's tags. Its nodes are looked at in a view that is never put in the page. */
function holdsNodes(content: TemplateRef<unknown>): boolean {
  return untracked(() => {
    const view = content.createEmbeddedView(undefined);
    const holds = view.rootNodes.length > 0;
    view.destroy();
    return holds;
  });
}

/**
 * The default slot of a component, or `undefined` when the caller left it out: the template named
 * `default`, else what stands between the component's tags. For a component that draws something else, or no box, without it:
 *
 * ```ts
 * private readonly content = viewChild.required<TemplateRef<unknown>>('content');
 * protected readonly defaultSlot = defaultSlot(this.content, this.slots);
 * ```
 * ```html
 * <ng-content select="[uiSlot]" />
 * <ng-template #content><ng-content /></ng-template>
 * @if (defaultSlot(); as body) { <div><ng-container [ngTemplateOutlet]="body" /></div> }
 * ```
 */
export function defaultSlot(content: Signal<TemplateRef<any>>, slots: Signal<SlotMap>): Signal<TemplateRef<any> | undefined> {
  const projected = computed(() => (holdsNodes(content()) ? content() : undefined));
  return computed(() => slots()['default'] ?? projected());
}
