import { isDevMode, reflectComponentType, untracked } from '@angular/core';
import type { ComponentRef, Type } from '@angular/core';
import { SIGNAL } from '@angular/core/primitives/signals';

/** What Angular itself writes an `input()` through. */
interface InputNode {
  transformFn?: (value: unknown) => unknown;
  applyValueToInputSignal(node: InputNode, value: unknown): void;
}

/** The property behind each input, by the name a template gives it. */
const PROPERTIES = new WeakMap<Type<unknown>, ReadonlyMap<string, string>>();
export function inputProperties(component: Type<unknown>): ReadonlyMap<string, string> {
  let known = PROPERTIES.get(component);
  if (!known) {
    known = new Map(reflectComponentType(component)?.inputs.map(({ templateName, propName }) => [templateName, propName]));
    PROPERTIES.set(component, known);
  }
  return known;
}

/**
 * Sets inputs of a component made from code, which declares them with `input()`.
 *
 * `ComponentRef.setInput` also marks every view around the component for a new check. A template that hands over an object it
 * makes anew each time (`{ ...link, class: 'x' }`) would then be drawn, and set the input again, without end. Here only what
 * reads the input is drawn again, as with an input that is bound in a template.
 */
export function setInputs({ componentType, instance }: ComponentRef<unknown>, values: Readonly<Record<string, unknown>>): void {
  const properties = inputProperties(componentType);
  untracked(() => {
    for (const [name, value] of Object.entries(values)) {
      const property = properties.get(name);
      if (property === undefined) {
        // eslint-disable-next-line no-console -- for whoever writes the template
        if (isDevMode()) console.error(`${componentType.name} has no input "${name}"`);
        continue;
      }
      const node = (instance as Record<string, Record<typeof SIGNAL, InputNode>>)[property]![SIGNAL];
      node.applyValueToInputSignal(node, node.transformFn ? node.transformFn(value) : value);
    }
  });
}
