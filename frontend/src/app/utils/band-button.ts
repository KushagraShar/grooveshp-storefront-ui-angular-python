import type { ButtonElementLook } from '@app/composables/use-button-element';
import type { BandGround } from './band-ground';

/**
 * What a band's heading row draws its "see all" button with where the
 * merchant leaves a setting out (`useButtonElement`): `components/page-section/band.ts`'s
 * small neutral button, outlined, or solid on the ink band;
 * `band-bold.ts`'s accent text link, `band-magazine.ts`'s
 * neutral one. A colour or style the merchant
 * chose draws over it; one left to the band keeps the band's own look
 * (`ButtonElement.ownLook`).
 */
export function bandButtonLook(
  surface: BandGround | 'inverted' | undefined,
  look?: 'bold' | 'magazine',
): ButtonElementLook {
  if (look === 'bold') return { color: 'secondary', variant: 'link', size: 'md' };
  if (look === 'magazine') return { color: 'neutral', variant: 'link', size: 'md' };
  return { color: 'neutral', variant: surface === 'inverted' ? 'solid' : 'outline', size: 'sm' };
}
