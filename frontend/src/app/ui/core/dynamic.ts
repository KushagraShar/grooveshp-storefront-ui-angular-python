import {
  DestroyRef, Directive, ViewContainerRef, computed, effect, inject, input, linkedSignal, reflectComponentType, signal, untracked,
} from '@angular/core';
import type { ComponentRef, OutputRef, Type } from '@angular/core';
import { useFailureReport } from '@core/error-capture';
import { useApp } from '@core/app-context';
import { keepServerPart, loadComponent, loadedComponent } from '@core/lazy-component';
import type { LostPart } from '@core/lazy-component';
import { usePendingDraw } from '@core/suspense';
import { inputProperties, setInputs } from './set-inputs';
import type { SlotMap } from './slot';

/** Props as an object: camelCase inputs, `class`, `onX` listeners, `data-*` and `aria-*`. */
export type ComponentProps = Readonly<Record<string, unknown>>;

/** Outputs that have another name than their event, since a DOM event has it too. */
const RENAMED_EVENTS: Readonly<Record<string, string>> = {
  change: 'changed', input: 'inputted', submit: 'submitted', reset: 'resetted', select: 'selected', close: 'closed', open: 'opened',
  focus: 'focused', blur: 'blurred', error: 'errored', load: 'loaded', cancel: 'cancelled', toggle: 'toggled', scroll: 'scrolled',
  drag: 'dragged', copy: 'copied', keydown: 'keydowned',
};
const camelCase = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

const OUTPUTS = new WeakMap<Type<unknown>, ReadonlySet<string>>();
function outputsOf(component: Type<unknown>): ReadonlySet<string> {
  let known = OUTPUTS.get(component);
  if (!known) {
    known = new Set(reflectComponentType(component)?.outputs.map(({ propName }) => propName));
    OUTPUTS.set(component, known);
  }
  return known;
}

/** Sorts props into what the component declares and what falls through to its root element. */
function sortProps(component: Type<unknown>, props: ComponentProps, slots: SlotMap | undefined) {
  const inputs = inputProperties(component);
  const outputs = outputsOf(component);
  const values: Record<string, unknown> = {};
  const listeners: Record<string, (value: unknown) => unknown> = {};
  const attrs: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    const input = camelCase(name);
    const [, update, event] = /^on(Update:)?([a-zA-Z].*)$/.exec(name) ?? [];
    if (name === 'class') values['rootClass'] = value;
    else if (name === 'rootAttrs') Object.assign(attrs, value);
    else if (inputs.has(input)) values[input] = value;
    else if (name === 'onClick' && inputs.has('press')) values['press'] = value;
    else if (event !== undefined && typeof value === 'function') {
      const output = camelCase(event[0]!.toLowerCase() + event.slice(1));
      const names = update ? [output, `${output}Change`] : [RENAMED_EVENTS[output], output];
      const declared = names.find(one => one !== undefined && outputs.has(one));
      if (declared) listeners[declared] = value as (value: unknown) => unknown;
      else attrs[name] = value;
    }
    else attrs[name] = value;
  }
  if (Object.keys(attrs).length) values['rootAttrs'] = attrs;
  if (slots) values['slotTemplates'] = slots;
  return { values, listeners };
}

/**
 * Draws a component from an object of props. A prop the component does not declare
 * goes on its root element.
 *
 * ```html
 * <ng-container [uiDynamic]="UiButton" [uiDynamicProps]="{ size: 'xs', ...action }" />
 * ```
 */
@Directive({ selector: 'ng-container[uiDynamic]', exportAs: 'uiDynamic' })
export class UiDynamic {
  readonly component = input.required<Type<unknown> | undefined>({ alias: 'uiDynamic' });
  readonly props = input<ComponentProps | undefined>(undefined, { alias: 'uiDynamicProps' });
  /** The slots of the component, by name. */
  readonly slots = input<SlotMap | undefined>(undefined, { alias: 'uiDynamicSlots' });

  private readonly shown = signal<unknown>(undefined);
  /** What was drawn, while it is there: what a template ref is on a component that is written by its tag. */
  readonly instance = this.shown.asReadonly();

  /** The component itself, once its script is there when it is a lazy one. */
  private readonly loaded = linkedSignal(() => {
    const component = this.component();
    return component && loadedComponent(component);
  });

  private readonly sorted = computed(() => {
    const component = this.loaded();
    return component && sortProps(component, this.props() ?? {}, this.slots());
  });

  constructor() {
    const app = useApp();
    const container = inject(ViewContainerRef);
    const destroyed = inject(DestroyRef);
    const draw = usePendingDraw();
    const report = useFailureReport();
    let drawn: ComponentRef<unknown> | undefined;
    let given: string[] = [];
    let isDrawn = false;

    const mark = container.element.nativeElement as ChildNode;
    const lostPart = (): LostPart => ({
      place: kept?.part ?? mark,
      holdsContent: untracked(this.slots)?.['default'] !== undefined,
      onGone: callback => void destroyed.onDestroy(callback),
    });
    let kept: ReturnType<typeof keepServerPart>;
    destroyed.onDestroy(() => kept?.remove());

    effect(() => {
      const component = this.component();
      if (!component || untracked(this.loaded)) return;
      void draw(async () => {
        let loaded: Type<unknown>;
        try { loaded = await loadComponent(component); }
        catch (error) {
          if (app.isHydrating) kept = keepServerPart(mark);
          throw error;
        }
        if (untracked(this.component) === component) this.loaded.set(loaded);
      }, 'load', lostPart);
    });
    effect((onCleanup) => {
      const component = this.loaded();
      if (!component) return;
      untracked(() => {
        try { drawn = container.createComponent(component); }
        catch (error) { report(error, component, 'setup'); }
      });
      given = [];
      isDrawn = false;
      onCleanup(() => {
        container.clear();
        drawn = undefined;
        this.shown.set(undefined);
      });
    });
    effect(() => {
      const values: Record<string, unknown> = this.sorted()?.values ?? {};
      const target = drawn;
      if (!target) return;
      // An input that is no longer given goes back to `undefined`.
      const gone = Object.fromEntries(given.map(name => [name, undefined]));
      setInputs(target, { ...gone, ...values });
      given = Object.keys(values);
      if (isDrawn) return;
      isDrawn = true;
      // Drawn here for the first time, so that a failure stays with whoever guards this part of the page.
      untracked(() => {
        try {
          target.changeDetectorRef.detectChanges();
          this.shown.set(target.instance);
        }
        catch (error) {
          container.clear();
          drawn = undefined;
          report(error, target.instance, 'draw');
        }
      });
    });
    effect((onCleanup) => {
      const listeners = Object.entries(this.sorted()?.listeners ?? {});
      const instance = drawn?.instance as Record<string, OutputRef<unknown>> | undefined;
      if (!instance) return;
      const subscriptions = listeners.map(([name, listener]) => instance[name]!.subscribe(value => void listener(value)));
      onCleanup(() => subscriptions.forEach(subscription => subscription.unsubscribe()));
    });
  }
}
