import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';

const LEVEL: ContextKey<Signal<number>> = Symbol('element-heading-level');
/** The deepest heading there is. */
const DEEPEST = 6;

/** Says the level of the headings of the elements below, as it is now: a title added or taken out in the editor moves the ones under it. */
export function provideElementHeading(level: () => number): void {
  provideContext(
    LEVEL,
    computed(() => Math.min(level(), DEEPEST)),
  );
}

/**
 * The level of an element's own title where it stands, so the headings of a
 * page a merchant composes keep their order whatever is put in what. What it
 * holds comes one level under it while it has a title (`titled`), else at its
 * own. Outside a free section an element's title comes under its section's
 * heading.
 */
export function useElementHeading(titled: () => boolean): Signal<number> {
  const level = injectContext(LEVEL, () => computed(() => 3), true);
  provideElementHeading(() => level() + (titled() ? 1 : 0));
  return level;
}
