import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';

/**
 * How the bands of a page meet, handed from the shell that lays them out to
 * each band (`components/page-section/band.ts`). `ruled`, the default: each
 * band its own
 * ground with a rule against its neighbour and padding above and below.
 * `open`: one ground with no rule between the bands, each spaced from the one
 * above by its own top padding, the way the base design's home board draws
 * them; a shell that lays bands edge to edge in that design provides it.
 */
export type BandFlow = 'ruled' | 'open';

const BAND_FLOW: ContextKey<BandFlow> = Symbol('band-flow');

export function provideBandFlow(flow: BandFlow) {
  provideContext(BAND_FLOW, flow);
}

export function useBandFlow(): BandFlow {
  return injectContext(BAND_FLOW, 'ruled');
}

const FOLLOWS_BAND: ContextKey<boolean> = Symbol('follows-band');

/**
 * Whether the section sits right under a band of its open run (a bold hero,
 * a bold band): the shell that lays the run out says so per section. A section
 * that rises over the band above (`store_assurances` as a card) rises only
 * then, never as a page's first section nor under a framed one.
 */
export function provideFollowsBand(follows: boolean) {
  provideContext(FOLLOWS_BAND, follows);
}

export function useFollowsBand(): boolean {
  return injectContext(FOLLOWS_BAND, false);
}
