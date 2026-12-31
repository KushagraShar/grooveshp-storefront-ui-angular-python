import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import { isServer } from '@core/platform';
import { reactiveState } from '@core/reactivity';
import type { RootAttrs } from '@ui/core/attrs';
import type { BuilderSection } from '@shared/types/builder';
import type { GA4PromotionData } from '@shared/types/ga4';
import { useGA4, useGA4Visibility } from './use-ga4';

type TrackingSection = () => { section: BuilderSection; position: number };
const TRACKING_SECTION: ContextKey<TrackingSection> = Symbol('tracking-section');

export function provideTrackingSection(section: TrackingSection) {
  provideContext(TRACKING_SECTION, section);
}

export function useTrackingSection() {
  return injectContext(TRACKING_SECTION, undefined);
}

/**
 * Bind to the creative itself so the carousel's navigation controls never count as a selection,
 * and count only a followed link: a click on its text or on the hero's search field is no selection.
 */
export function usePromotionTracking(title: () => string | undefined) {
  const section = useTrackingSection();
  const ga4 = useGA4();
  const creatives = reactiveState(new Map<number, { element: HTMLElement; payload: GA4PromotionData }>());
  const viewed = reactiveState(new Set<number>());

  useGA4Visibility(
    ga4.canTrack,
    () => [...creatives].flatMap(([slot, creative]) => (viewed.has(slot) ? [] : [creative.element])),
    (element) => {
      for (const [slot, creative] of creatives) {
        if (creative.element === element) {
          ga4.trackViewPromotion(creative.payload);
          viewed.add(slot);
          break;
        }
      }
    },
  );

  const bindingOf = (index: number | undefined, name: string | undefined): RootAttrs => {
    if (!section || isServer) return {};
    const block = section();
    const slot = index ?? block.position;
    const promotion = title() || name;
    const creative = name || promotion;
    const payload = {
      promotion_id: block.section.id,
      ...(promotion && { promotion_name: promotion }),
      ...(creative && { creative_name: creative }),
      creative_slot: String(slot),
    };

    return {
      ref(element: Element | null) {
        if (element instanceof HTMLElement) creatives.set(slot, { element, payload });
        else creatives.delete(slot);
      },
      onClickCapture(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('a[href]')) ga4.trackSelectPromotion(payload);
      },
    };
  };
  // The same object for as long as it says the same, or every drawing would put it on its element again.
  const bindings = new Map<string, Signal<RootAttrs>>();
  return (index?: number, name?: string): RootAttrs => {
    const key = `${index} ${name}`;
    if (!bindings.has(key)) bindings.set(key, computed(() => bindingOf(index, name)));
    return bindings.get(key)!();
  };
}
