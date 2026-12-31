import { computed, signal } from '@angular/core';
import type { Signal, TemplateRef, Type, WritableSignal } from '@angular/core';
import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import type { BuilderPage } from '@shared/types/builder';
import { layoutAccepts } from '@shared/utils/static-layout-routes';
import type { ComponentProps } from '@ui/core/dynamic';
import { showsTrail } from '@app/utils/ui-element';

/** The trail over a page (home, then where the page stands), as its store has it. */
/** A trail as its design draws it: a template, or a component and its props. */
export type TrailDrawing = TemplateRef<unknown> | { component: Type<unknown>; props?: ComponentProps };

export interface PageTrailState {
  /** Whether it stands at the page's own place for it: the store neither left it out (`hideTrail`) nor put it in a section that shows it (`withPlacedTrail`). */
  atTop: Signal<boolean>;
  /** What draws it, in the page's design: the first to say so, the page itself or its `PageTrail`. */
  crumbs: WritableSignal<(() => TrailDrawing | undefined) | undefined>;
}

const PAGE_TRAIL: ContextKey<PageTrailState> = Symbol('page-trail');

/** Where the store of the page `pageKey` has its trail: at the top of every page that says nothing of it, or holds it in a section it does not take (`layoutAccepts`). Handed down to what the page draws, but by the band inside an article, which leads no page. */
export function providePageTrail(page: () => BuilderPage | null, pageKey: string): PageTrailState {
  const accepts = layoutAccepts(pageKey);
  const placed = computed(
    () =>
      page()?.sections.some(
        ({ componentType, props }) => accepts?.includes(componentType) !== false && showsTrail(props),
      ) ?? false,
  );
  const trail: PageTrailState = {
    atTop: computed(() => !placed() && page()?.settings?.hideTrail !== true),
    crumbs: signal(undefined),
  };
  if (pageKey !== 'blog-post-middle') provideContext(PAGE_TRAIL, trail);
  return trail;
}

/** The trail of the page around, or `undefined` outside a page of the store's sections (the checkout). */
export const usePageTrail = () => injectContext(PAGE_TRAIL, undefined);

/** Whether a page draws its trail in its own place for it: always, outside a page of the store's sections. */
export function useTrailAtTop(): Signal<boolean> {
  const trail = usePageTrail();
  return computed(() => trail?.atTop() ?? true);
}
